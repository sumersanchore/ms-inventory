"use client";

import {Editor} from "./masters"
import { useState } from "react";
import {
  panel,
  button,
  grid,
  attempt,
  Primary,
  Field,
  Toggle,
  Summary,
  formData,
  Register,
  today,
  type Result,
  type Props,
  type Payload,
  type Values,
} from "./common";
const templates: Record<string, string> = {
  items: "sku,name,unit,kind,tracking,barcode",
  parties: "code,name,role,gstin,email,phone",
  employees: "code,name,department,phone",
  openings: "kind,sku,location,unit,qty,actual,unitCost,trackingCode,expiresOn,party,amount",
};
export function Migration({ screen, ...props }: Props & { screen: number }) {
  return screen === 11 ? <Import {...props} /> : <Opening {...props} />;
}
function Import({ send }: Props) {
  const [entity, choose] = useState("items"),
    [file, setFile] = useState<Payload>(),
    [sheets, setSheets] = useState<Result["sheets"]>(),
    [sheet, pick] = useState(""),
    [batch, review] = useState<Result>(),
    [exclude, setExclude] = useState<number[]>([]),
    [key, setKey] = useState(""),
    [mapping, map] = useState<Values>({}),
    [error, fail] = useState("");
  const selected = sheets?.find((s) => s.sheet === sheet);
  const columns = templates[entity]!.split(",");
  const invalidate = () => {
    review(undefined);
    setExclude([]);
    setKey(crypto.randomUUID());
  };
  async function inspect(input: File) {
    invalidate();
    setSheets(undefined);
    fail("");
    try {
      if (input.size > 1048576 || !/[.](csv|xlsx)$/i.test(input.name))
        throw new Error("Select a CSV or XLSX up to 1 MiB");
      const buffer = new Uint8Array(await input.arrayBuffer());
      let bytes = "";
      for (const b of buffer) bytes += String.fromCharCode(b);
      const source = { fileName: input.name, file: btoa(bytes) };
      const result = await send("imports", { action: "inspect", ...source }, undefined, true);
      setFile(source);
      setSheets(result.sheets);
      pick(result.sheets?.[0]?.sheet ?? "");
    } catch (e) {
      fail(e instanceof Error ? e.message : "File unavailable");
    }
  }
  return (
    <>
      <section className={panel}>
        <h2 className="font-semibold">1 · Choose data</h2>
        <Field
          k="entity"
          label="Entity"
          options={Object.keys(templates)}
          initial={entity}
          on={(v) => {
            choose(v);
            map({});
            invalidate();
          }}
        />
        <a
          className="inline-block text-[#0057A8] underline"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(templates[entity] + "\r\n")}
          download={entity + ".csv"}
        >
          Download CSV template
        </a>
        <p>
          Use up to 500 rows.{" "}
          {entity === "openings"
            ? "Use stock with a sellable location code, or AR / AP with a party code. Enter cost per base unit."
            : entity === "parties"
              ? "Use customer, supplier or both for role."
              : "Use existing unit symbols for stock."}
        </p>
        <label className="block">
          CSV or XLSX
          <input
            className="block max-w-full py-3"
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => {
              const input = e.target.files?.[0];
              if (input) void inspect(input);
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
      </section>
      {selected && (
        <form
          className={panel}
          onSubmit={(e) => {
            const f = formData(e);
            const columns = Object.fromEntries(
              Object.entries(f)
                .filter(([k, v]) => k.startsWith("column-") && v)
                .map(([k, v]) => [k.slice(7), v]),
            );
            attempt(
              send(
                "imports",
                {
                  ...file,
                  action: "validate",
                  entity,
                  sheet,
                  mapping: columns,
                  policy: f.policy,
                  businessDate: f.businessDate,
                  importKey: key,
                },
                undefined,
                true,
              ).then(review),
            );
          }}
        >
          <h2 className="font-semibold">2 · Preview and map columns</h2>
          <div className={grid}>
            <Field
              k="sheet"
              label="Sheet"
              initial={sheet}
              options={sheets!.map((s) => s.sheet)}
              on={(s) => {
                pick(s);
                invalidate();
              }}
            />
            <Field
              key={entity}
              k="policy"
              label="Duplicates"
              initial="reject"
              options={entity === "openings" ? ["reject"] : ["reject", "skip", "update"]}
              on={invalidate}
            />
            <Field
              k="businessDate"
              label="Cutover date"
              type="date"
              initial={today()}
              on={invalidate}
            />
          </div>
          {selected.sample.map((r, i) => (
            <p key={i} className="break-words">
              {r.join(" · ")}
            </p>
          ))}
          <div className={grid}>
            {columns.map((k) => (
              <Field
                key={sheet + k + entity}
                label={k}
                k={"column-" + k}
                initial={
                  mapping[k] ?? selected.headers?.find((h) => h.toLowerCase() === k.toLowerCase())
                }
                options={selected.headers ?? []}
                optional
                on={(v) => {
                  map({ ...mapping, [k]: v });
                  invalidate();
                }}
              />
            ))}
          </div>
          <label className="block break-all">
            Import key
            <input
              required
              className="block min-h-11 w-full rounded-[12px] border px-2"
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                review(undefined);
              }}
            />
          </label>
          <Primary>Validate rows</Primary>
        </form>
      )}
      {batch && (
        <>
          <Summary result={batch} />
          {!batch.committed && (
            <form
              className={panel}
              onSubmit={(e) => {
                const f = formData(e);
                attempt(
                  send("imports", {
                    action: "confirm",
                    batchId: batch.batchId,
                    digest: batch.digest,
                    mappingHash: batch.mappingHash,
                    excluded: exclude,
                    reconciled: !!f.reconciled,
                  }).then(() => {
                    review(undefined);
                    setSheets(undefined);
                  }),
                );
              }}
            >
              <h2 className="font-semibold">3 · Review and confirm</h2>
              {batch.rows?.map((r) => (
                <div key={r.row} className="break-words border-t py-2">
                  <strong>Row {r.row}</strong> ·{" "}
                  {Object.entries(r.raw)
                    .filter(([, v]) => v)
                    .map(([k, v]) => k + " " + v)
                    .join(" · ")}{" "}
                  {r.skipped
                    ? " · Skip duplicate"
                    : r.review?.baseQty
                      ? " → " + r.review.baseQty + " " + r.review.unit
                      : ""}
                  {r.error && (
                    <>
                      <p className="text-[#D32F2F]">{r.error}</p>
                      <Toggle
                        k={"exclude" + r.row}
                        label="Exclude this row"
                        on={(v) =>
                          setExclude(v ? [...exclude, r.row] : exclude.filter((n) => n !== r.row))
                        }
                      />
                    </>
                  )}
                </div>
              ))}
              {entity === "openings" && (
                <label className="block">
                  <input required type="checkbox" name="reconciled" /> I reconciled stock, value,
                  receivables and payables.
                </label>
              )}
              <Primary
                disabled={batch.rows?.some((r) => r.error && !exclude.includes(r.row)) ?? true}
              >
                Import valid batch
              </Primary>
            </form>
          )}
        </>
      )}
    </>
  );
}
function Opening({ data, send }: Props) {
  const [inline,show]=useState(0),[partyId,setParty]=useState("")
  const [kind, choose] = useState("stock"),
    [entry, setEntry] = useState(0),
    [selected, pick] = useState(""),
    [unit, setUnit] = useState(""),
    [review, setReview] = useState<Result>(),
    [body, setBody] = useState<Payload>(),
    [lines, setLines] = useState<Values[]>([]);
  const item = data.items.find((i) => i.id === selected);
  const conversions = data.conversions.filter((x) => x.item_id === selected);
  const measured = conversions.find((x) => x.unit_id === unit)?.measured;
  return (
    <>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={()=>show(1)}>New item</button><button className={button} onClick={()=>show(8)}>New contact</button></div>
      {inline!==0&&<Editor key={inline} screen={inline} data={data} record={undefined} clear={()=>show(0)} send={async(path,body,version,preview)=>{
       const result=await send(path,body,version,preview)
       if(path==="masters/items"){choose("stock");pick(result.id);setUnit("")}
       if(path==="masters/parties"){choose(body.customer?"AR":"AP");setParty(result.id)}
       setReview(undefined)
       return result
      }}/>}
      <form
        className={panel}
        key={entry}
        onChange={() => setReview(undefined)}
        onSubmit={(e) => {
          const f = formData(e);
          const { businessDate, ...fields } = f;
          const row = Object.fromEntries(Object.entries(fields).filter(([, v]) => v));
          const list = [...lines, row];
          if ((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "add") {
            setLines(list);
            for (const input of e.currentTarget.querySelectorAll<HTMLInputElement>(
              'input[type="number"],input[name="trackingCode"]',
            ))
              input.value = "";
            setReview(undefined);
            return;
          }
          const payload = { businessDate, sourceId: crypto.randomUUID(), lines: list };
          setBody(payload);
          attempt(send("openings", payload, undefined, true).then(setReview));
        }}
      >
        <div className={grid}>
          <Field k="businessDate" label="Cutover date" type="date" initial={today()} />
          <Field
            key={kind} k="kind"
            label="Stock / AR receivable / AP payable"
            options={["stock", "AR", "AP"]}
            initial={kind}
            on={choose}
          />
          {kind === "stock" ? (
            <>
              <Field
                key={data.items.some(a=>a.id===selected)?selected:"waiting"} initial={selected} k="itemId"
                label="Item"
                options={data.items.filter((i) => i.kind !== "service")}
                on={(v) => {
                  pick(v);
                  setUnit("");
                }}
              />
              <Field
                k="locationId"
                label="Warehouse / sellable bin"
                options={data.locations.filter(
                  (l) => l.bucket === "sellable" && !l.archived_at && !l.frozen_by_count_id,
                )}
              />
              <Field
                key={selected}
                k="unitId"
                label="Entered unit"
                options={data.units.filter(
                  (u) => item?.base_unit_id === u.id || conversions.some((x) => x.unit_id === u.id),
                )}
                on={setUnit}
                initial={item?.base_unit_id}
              />
              <Field k="qty" label="Entered quantity" type="number" />
              {measured && <Field k="actual" label={"Actual " + item?.unit_symbol} type="number" />}
              <Field
                k="unitCost"
                label={"Cost per " + (item?.unit_symbol ?? "base unit") + " (₹)"}
                type="number"
              />
              {item && item.tracking !== "none" && (
                <Field k="trackingCode" label={item.tracking + " code"} />
              )}
              {item?.tracking === "lot" && (
                <Field k="expiresOn" label="Expiry" type="date" optional />
              )}
            </>
          ) : (
            <>
              <Field
                key={data.parties.some(a=>a.id===partyId)?partyId:"waiting"} initial={partyId} k="partyId"
                label="Party"
                options={data.parties.filter((p) => (kind === "AR" ? p.customer : p.supplier))}
              />
              <Field k="amount" label="Unpaid (₹)" step="0.01" type="number" />
            </>
          )}
        </div>
        {lines.map((line, i) => (
          <p key={i} className="break-words">
            {Object.values(line).join(" · ")}{" "}
            <button
              className={button}
              type="button"
              onClick={() => {
                setLines(lines.filter((l) => l !== line));
                setReview(undefined);
              }}
            >
              Remove
            </button>
          </p>
        ))}
        <div className="flex flex-wrap gap-2">
          <button className={button} value="add">
            Keep row and enter another
          </button>
          <Primary>Preview totals</Primary>
        </div>
      </form>
      {review && (
        <form
          className={panel}
          onSubmit={(e) => {
            e.preventDefault();
            attempt(
              send("openings", { ...body, review: review.review, reconciled: true }).then(() => {
                setReview(undefined);
                setLines([]);
                setEntry((n) => n + 1);
                pick("");
                setUnit("");
                choose("stock");
              }),
            );
          }}
        >
          <Summary result={review} />
          <label className="block">
            <input type="checkbox" required /> I reconciled quantities, stock value and separate
            dues.
          </label>
          <Primary>Post opening</Primary>
        </form>
      )}
      <Register
        rows={data.openings}
        columns={{
          number: "Number",
          business_date: "Cutover",
          state: "Status",
          basis: "Kind",
          unit: "Unit",
          party_name: "Party",
          unpaid: "Unpaid",
          total_qty: "Base quantity",
          total_value: "Stock value",
        }}
      />
      {data.openings.some((d) => d.state === "posted") && (
        <form
          className={panel}
          onSubmit={(e) => {
            const f = formData(e);
            attempt(send("openings/reverse", f));
          }}
        >
          <Field
            k="documentId"
            label="Opening to correct"
            options={data.openings.filter((d) => d.state === "posted")}
          />
          <Field k="reason" label="Reason for reversal" />
          <button className={button}>Post linked reversal</button>
        </form>
      )}
    </>
  );
}
