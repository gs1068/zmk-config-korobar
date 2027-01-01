import { type ComponentProps, lazy, Suspense } from "react";

import type { Korobar3D as Eager } from "./Korobar3D";

const Impl = lazy(() => import("./Korobar3D").then((m) => ({ default: m.Korobar3D })));

export function Korobar3D(props: ComponentProps<typeof Eager>) {
  return (
    <Suspense fallback={null}>
      <Impl {...props} />
    </Suspense>
  );
}
