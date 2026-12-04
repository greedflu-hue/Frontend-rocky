import type { ReactNode } from 'react';

export function DataTable({ headings, children, compact = false }: {
  headings: readonly string[];
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className="overflow-auto">
      <table className={`w-full border-collapse text-left text-[.86rem] [&_td]:border-t [&_td]:border-line [&_td]:py-3 [&_tbody_tr:hover]:bg-row-hover ${
        compact
          ? 'table-fixed [&_td]:px-2 [&_th]:px-2 [&_th]:wrap-anywhere [&_th:nth-child(1)]:w-[34%] [&_th:nth-child(2)]:w-[12%] [&_th:nth-child(3)]:w-[29%] [&_th:nth-child(4)]:w-[25%]'
          : 'min-w-[550px] [&_td]:px-3.5 [&_th]:px-3.5'
      }`}>
        <thead className="bg-sky-panel text-[.78rem] text-muted">
          <tr>
            {headings.map((heading) => (
              <th key={heading} scope="col" className="py-2.5 font-[750]">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
