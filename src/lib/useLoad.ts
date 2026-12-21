import { useEffect, useState, type DependencyList } from "react";

/**
 * The answer of `load`, asked again whenever `deps` change. An answer that arrives after a
 * newer request (or after the component left the screen) is ignored. While reloading the
 * previous answer stays on screen, unless `reset` clears it first.
 */
export function useLoad<T>(
  load: () => Promise<T>,
  deps: DependencyList,
  reset = false,
): { data: T | null; error: string | null } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    if (reset) setData(null);
    load()
      .then((value) => alive && setData(() => value))
      .catch((err: unknown) => alive && setError(String(err)));
    return () => {
      alive = false;
    };
    // `deps` are the inputs of `load`, given by the caller.
  }, deps);

  return { data, error };
}
