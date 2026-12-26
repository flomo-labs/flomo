import {
  LibraryPage,
  libraryMetadata,
  type LibrarySearchParams,
} from "@/app/_library/library-page";

export const generateMetadata = libraryMetadata;

export default function BibliotecaSeriesPage({
  searchParams,
}: {
  searchParams: LibrarySearchParams;
}) {
  return <LibraryPage type="tv" searchParams={searchParams} />;
}
