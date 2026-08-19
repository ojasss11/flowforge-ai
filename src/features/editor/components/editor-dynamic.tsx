"use client";

import dynamic from "next/dynamic";
import { EditorRouteSkeleton } from "./editor-route-skeleton";

export const DynamicEditor = dynamic(
  () => import("./editor").then((mod) => mod.Editor),
  {
    ssr: false,
    loading: () => <EditorRouteSkeleton />,
  },
);
