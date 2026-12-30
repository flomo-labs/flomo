"use client";

import { Icon } from "@/components/icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";

// Menu "···" de um comentário: denunciar (de outra pessoa) ou editar e apagar
// (o próprio).
export function CommentMenu({
  label,
  items,
}: {
  label: string;
  items: {
    label: string;
    icon: "flag" | "create" | "trash";
    destructive?: boolean;
    onSelect: () => void;
  }[];
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<IconButton size="sm" aria-label={label} />}>
        <Icon name="ellipsisHorizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-40">
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            variant={item.destructive ? "destructive" : "default"}
            onClick={item.onSelect}
          >
            <Icon name={item.icon} />
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
