import {
  LibraryPage,
  libraryMetadata,
  type LibrarySearchParams,
} from "@/app/_library/library-page";

export const generateMetadata = libraryMetadata;

export default function BibliotecaPage({
  searchParams,
}: {
  searchParams: LibrarySearchParams;
}) {
  return <LibraryPage type="all" searchParams={searchParams} />;
}
