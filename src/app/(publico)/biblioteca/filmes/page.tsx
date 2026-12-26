import {
  LibraryPage,
  libraryMetadata,
  type LibrarySearchParams,
} from "@/app/_library/library-page";

export const generateMetadata = libraryMetadata;

export default function BibliotecaFilmesPage({
  searchParams,
}: {
  searchParams: LibrarySearchParams;
}) {
  return <LibraryPage type="movie" searchParams={searchParams} />;
}
