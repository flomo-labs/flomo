import { contactEmail } from "@/content/legal";
import { textLinkVariants } from "@/components/text-link";

export function ContactInfo() {
  return (
    <a href={`mailto:${contactEmail}`} className={textLinkVariants()}>
      {contactEmail}
    </a>
  );
}
