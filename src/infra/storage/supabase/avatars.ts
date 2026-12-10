import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { AvatarStorage } from "@/domain/profile/ports";

// Fotos de perfil no Supabase Storage (docs/troca-de-ferramentas.md): o único
// lugar, com o adaptador de login, que importa o SDK. Bucket público
// `avatars` (migration 0061) sem policy de escrita: só o servidor grava, com
// a chave secreta (ignora o RLS), depois de conferir a sessão. Cada foto fica
// em `<id do usuário>/<uuid>.webp`; trocar a foto gera um caminho novo, então
// o endereço muda e nenhum cache mostra a foto velha.
const BUCKET = "avatars";

export function createAvatarStorage(): AvatarStorage {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY precisam estar definidas no servidor.",
    );
  }
  const bucket = createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }).storage.from(BUCKET);

  return {
    async put(userId, webp) {
      const path = `${userId}/${randomUUID()}.webp`;
      const { error } = await bucket.upload(path, webp, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) throw error;
      return { url: bucket.getPublicUrl(path).data.publicUrl };
    },

    async removeAll(userId, exceptUrl) {
      const { data, error } = await bucket.list(userId, { limit: 100 });
      if (error) throw error;
      const stale = (data ?? [])
        .map((file) => `${userId}/${file.name}`)
        .filter((path) => !exceptUrl || !exceptUrl.endsWith(`/${path}`));
      if (stale.length === 0) return;
      const { error: removeError } = await bucket.remove(stale);
      if (removeError) throw removeError;
    },
  };
}
