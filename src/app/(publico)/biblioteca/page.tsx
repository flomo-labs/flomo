import {
  LibraryPage,
  libraryMetadata,
  type LibrarySearchParams,
} from "@/app/_library/library-page";
import { NoticeHost } from "@/app/_notices/notice-host";
import { Suspense } from "react";

export const generateMetadata = libraryMetadata;

export default function BibliotecaPage({
  searchParams,
}: {
  searchParams: LibrarySearchParams;
}) {
  return (
    <>
      <LibraryPage type="all" searchParams={searchParams} />
      <Suspense fallback={null}>
        <NoticeHost />
      </Suspense>
    </>
  );
}
