import Link from "next/link";

// Lembrete para informar a data de nascimento (em Conta), nas seções de
// privacidade que dependem dela.
export function BirthDateReminder({
  text,
  linkText,
  href,
}: {
  text: string;
  linkText: string;
  href: string;
}) {
  return (
    <p className="rounded-xl bg-muted p-3 text-sm">
      {text}{" "}
      <Link href={href} className="font-medium underline">
        {linkText}
      </Link>
    </p>
  );
}
