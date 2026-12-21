import { useEffect, useState } from "react";
import { supabase, adminSupabase } from "@/lib/supabase/client";
import { toast } from "sonner";
export type Row = Record<string, any>;
export type Scope = {
  semester: number;
  subjectId: string;
  unitId: string;
  topicId: string;
};
export const empty = { semester: 0, subjectId: "", unitId: "", topicId: "" };
export async function run(
  query: PromiseLike<{ data: any; error: any }>,
  done?: (data: any) => void,
) {
  try {
    const { data, error } = await query;
    if (error) throw error;
    done?.(data);
  } catch (e) {
    toast.error((e as Error).message || "Could not save changes. Try again.");
  }
}
export function useRows(
  key: unknown,
  load: (signal: AbortSignal) => PromiseLike<{ data: any; error: any }>,
) {
  const [rows, set] = useState<Row[]>([]),
    [state, status] = useState("Loading…"),
    [v, refresh] = useState(0);
  const dependency = JSON.stringify(key);
  useEffect(() => {
    const c = new AbortController();
    set([]);
    status("Loading…");
    async function fetchRows() {
      try {
        const { data, error } = await load(c.signal);
        if (c.signal.aborted) return;
        if (error) throw error;
        set(data || []);
        status(data?.length ? "" : "Nothing here yet.");
      } catch (e) {
        if (!c.signal.aborted)
          status((e as Error).message || "Unable to load data.");
      }
    }
    void fetchRows();
    return () => c.abort();
  }, [dependency, v]);
  return { rows, state, reload: () => refresh((n) => n + 1) };
}
export function filter(query: any, f: Scope) {
  for (const [key, id] of Object.entries({
    semester: f.semester,
    subject_id: f.subjectId,
    unit_id: f.unitId,
    topic_id: f.topicId,
  }))
    if (id) query = query.eq(key, id);
  return query;
}
export function Filters({
  f,
  change,
  admin = false,
  version = 0,
}: {
  f: Scope;
  change: (s: Scope) => void;
  admin?: boolean;
  version?: number;
}) {
  const db = admin ? adminSupabase : supabase;
  const { rows: sem } = useRows([version, admin], (signal) =>
    db.from("semesters").select("*").order("number").abortSignal(signal),
  );
  const subjects = useRows([version, f.semester], (signal) =>
    filter(db.from("subjects").select("*"), { ...empty, semester: f.semester })
      .order("code")
      .limit(150)
      .abortSignal(signal),
  );
  const units = useRows([version, f.subjectId], (signal) =>
    f.subjectId
      ? db
          .from("units")
          .select("*")
          .eq("subject_id", f.subjectId)
          .order("unit_number")
          .abortSignal(signal)
      : Promise.resolve({ data: [], error: null }),
  );
  const topics = useRows([version, f.unitId], (signal) =>
    f.unitId
      ? db
          .from("topics")
          .select("*")
          .eq("unit_id", f.unitId)
          .order("title")
          .abortSignal(signal)
      : Promise.resolve({ data: [], error: null }),
  );
  return (
    <section>
      <div className="fields">
        <label>
          Semester
          <select
            value={f.semester}
            onChange={(e) => change({ ...empty, semester: +e.target.value })}
          >
            <option value={0}>All semesters</option>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {sem.find((s) => s.number === n)?.title || "Semester " + n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Subject
          <select
            value={f.subjectId}
            onChange={(e) =>
              change({
                ...empty,
                semester:
                  subjects.rows.find((r) => r.id === e.target.value)
                    ?.semester || f.semester,
                subjectId: e.target.value,
              })
            }
          >
            <option value="">All subjects</option>
            {subjects.rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} · {r.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Unit
          <select
            disabled={!f.subjectId}
            value={f.unitId}
            onChange={(e) =>
              change({ ...f, unitId: e.target.value, topicId: "" })
            }
          >
            <option value="">All units</option>
            {units.rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.unit_number}. {r.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Topic
          <select
            disabled={!f.unitId}
            value={f.topicId}
            onChange={(e) => change({ ...f, topicId: e.target.value })}
          >
            <option value="">All topics</option>
            {topics.rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      {f.semester > 0 && (
        <small>
          {sem.find((r) => r.number === f.semester)?.source}{" "}
          {!sem.find((r) => r.number === f.semester)?.verified &&
            " · Draft structure awaiting verification"}
        </small>
      )}
    </section>
  );
}
export function Pager({
  page,
  set,
  more,
}: {
  page: number;
  set: (n: number) => void;
  more: boolean;
}) {
  return page || more ? (
    <div className="row">
      <button disabled={!page} onClick={() => set(page - 1)}>
        Previous
      </button>
      Page {page + 1}
      <button disabled={!more} onClick={() => set(page + 1)}>
        Next
      </button>
    </div>
  ) : null;
}
