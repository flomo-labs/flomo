import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/80",
        outline:
          "bg-field-fill hover:bg-[color-mix(in_oklch,var(--field-fill),var(--foreground)_8%)] hover:text-foreground aria-expanded:bg-[color-mix(in_oklch,var(--field-fill),var(--foreground)_8%)] aria-expanded:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-foreground/6 hover:text-foreground aria-expanded:bg-foreground/6 aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/12 focus-visible:border-destructive/50 focus-visible:ring-destructive/20",
        link: "text-accent-text underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-control gap-1.5 px-4 pointer-coarse:h-touch has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-control-xs gap-1 px-2 text-xs in-data-[slot=button-group]:rounded-field has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        // `text-xs`, não `text-caption`: o `cn` trata este como cor e descarta a
        // cor da variante (#575).
        sm: "h-control-sm pointer-coarse:h-touch gap-1 px-3.5 text-xs in-data-[slot=button-group]:rounded-field has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-control-lg pointer-coarse:h-touch gap-1.5 px-4.5 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
        icon: "size-control pointer-coarse:size-touch",
        "icon-xs":
          "size-control-xs in-data-[slot=button-group]:rounded-field [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-control-sm pointer-coarse:size-touch in-data-[slot=button-group]:rounded-field",
        "icon-touch": "size-touch",
        "icon-lg": "size-control-lg pointer-coarse:size-touch",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
