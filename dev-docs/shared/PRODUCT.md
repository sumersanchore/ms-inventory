# Industrial inventory product requirements

Consolidated npm edition. Use [the single-package architecture](NPM-ARCHITECTURE.md) and [the execution prompt](../MASTER-PROMPT.md). Offline behavior and workflow references are aligned to the phase files. The 10 phases are the build sequence. Pilot priorities below describe business scope.

## Product decision

One named administrator runs one industrial business from desktop or phone. The owner should be able to receive a shipment, issue material and explain any balance without entering the same information twice. Workers, vendors and customers are records with no login. The platform team operates a separate console.

**Version 1.0 • Proposed scope for review.** India, INR, one tax registration and two warehouses. Test ₹499 monthly or ₹4,999 annually plus applicable tax, a 14-day trial, 10,000 active SKUs, 2 GB and 5,000 posted movement documents per calendar month. One document counts once regardless of lines. Exempt reversals and safety corrections. Warn at 80% and 100%. Keep movement recording available during pilot overages and flag for review.

**Daily navigation.** Home, Items, Inventory, Purchases, Sales and Reports stay visible. Enable Production, Job Work and Tools independently in Settings. More contains contacts, expenses, labels and settings. Search by SKU, barcode, serial, party or document number. Preserve filters and scroll on return.

**Simple mode.** Home → Receive purchase → scan item → enter quantity and cost → Post receipt. Home → Sell now → choose customer → scan item → enter quantity → Dispatch and invoice. Show payment as a separate optional action. Hide order, inspection and packing screens until selected. Every shortcut creates the same linked records as the full flow.

## Screen conventions

Each row defines one screen or panel. Input fields are required unless marked ? for optional or qualified by a condition. Values after “Show” are read-only. A linked source supplies defaults and limits quantities to its open lines. Use searchable selectors for references, calendar controls for dates and numeric keypads for quantities. Default today and the last active warehouse. Never guess a serial number.

**Registers and details.** All document modules open on a searchable list with number, date, party or job, warehouse, quantity by unit, amount where applicable and status. Filter by these fields and date range. New opens the form. Detail shows original lines, linked documents, open balances, files, activity and next valid action. Allow print, PDF, duplicate as draft and export. Empty lists offer Create or Import where supported.

**Shared document fields.** Auto number, business date, reference?, notes?, attachments?, system status, actor and timestamps. Drafts can be edited or discarded. Review shows stock and financial effects. Post validates everything together. On error keep entries and focus the first failed field. On success show the number, resulting balances and next action. On enrolled devices, supported commands save to the encrypted queue and sync automatically. Only a server acknowledgement confirms a posting. Follow the screen’s offline mode.

**Stock lines (S).** Warehouse, bin if enabled, item, positive quantity, unit, lot or serials if tracked, measured base quantity if variable weight. Show conversion, available balance and projected balance. Split across bins or lots. Require one distinct serial per whole unit. Services never create stock lines.

**Trade lines (T).** Item or service, description?, quantity, unit, rate, discount? in percent or INR, tax code, applicable HSN/SAC. Show taxable value, component taxes and total. Monetary documents include party address snapshot, supply state, tax mode, freight?, rounding?, terms? and due date for credit. Apply discount before tax, round line amounts to paise, sum lines and show rounding separately.

## Access and first use

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|A01 Register|Owner name, email, password, terms acceptance, phone?|Verify email with expiring code. Resume incomplete setup without a second company.|
|A02 Sign in and recovery|Email, password, second factor if enabled, recovery code or reset token|Rate limit failures. Expire reset links after use and revoke prior sessions on reset.|
|A03 Business setup|Legal name, state, address, PIN, tax status, GSTIN if registered, fiscal start, logo?|Default INR and India time. Validate registration format and state. Create primary warehouse.|
|A04 Setup checklist|Industry, enabled modules, opening date, import or manual choice|Guide through units → items → opening stock → first movement. Allow skip and resume.|
|A05 Home|Period?, warehouse?, item group?|Show stock value, WIP, shortages, overdue orders, vendor custody, tool dues and today’s movements. Tap any card for underlying rows.|
|A06 Quick entry|Purpose, scan or search, S, party for trade, cost or rate for trade|Route to receipt, sale, internal issue or return. Show the movement type before posting.|

## Masters and migration

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|M01 Item|Name, unique SKU, type, base unit, tracking mode, category?, brand?, barcode?, image?, drawing?|Types include raw, semi-finished, finished, resale, consumable, spare, packaging, scrap, tool and service. Lock base unit and tracking after first posting.|
|M02 Item purchasing and pricing|Purchase cost?, selling rate?, preferred vendor?, tax code?, HSN/SAC?, reorder point and target per enabled location, lead days?, safety stock?|Target must exceed trigger. Missing rates prompt at trade entry. Show last purchase and current average cost separately.|
|M03 Groups and variants|Group name, attributes, values, SKU per combination|Generate variants with independent balances. Reject duplicate combinations. Show group totals by compatible unit.|
|M04 Categories and brands|Name, kind, parent for subcategory, active flag|Prevent hierarchy loops. Archive referenced records. Block archive of items with stock or open obligations.|
|M05 Specifications|Category, field label, type, unit?, allowed values?, required flag|Support grade, diameter, length, model and drawing revision. Validate per category.|
|M06 Units and conversion|Unit name, symbol, precision, item, alternate unit, fixed factor or measured mode|One alternate equals factor × base. Store original input and factor on each line. Require actual kg for variable coils.|
|M07 Warehouse and bin|Code, name, address, default flag, zone?, rack?, shelf?, bin code if enabled|Unique bin within warehouse. Block closing until balances and pending transfers clear.|
|M08 Contacts|Customer or supplier or both, display name, billing and delivery addresses?, GST status, GSTIN if registered, email?, phone?, credit days?, limit?|Warn on duplicate tax IDs and credit excess. Show open documents and balance by role.|
|M09 Price list|Name, customer or supplier scope, valid dates, item, unit, minimum quantity, rate|Apply matching party price before default. Reject overlapping tiers with identical priority.|
|M10 Employee and department|Employee ID, name, department, phone?, active flag|Assign materials or tools. Block removal while tools remain outstanding.|
|M11 Import wizard|Entity, CSV or XLSX, sheet, column mapping, duplicate policy, import key|Template → preview → validate → confirm. Report row, column and fix. Skip or update masters explicitly. Never overwrite posted stock. Repeated import key returns original result.|
|M12 Opening balances|Cutover date, S, unit cost, party and unpaid amount if importing dues separately|Preview totals by warehouse and party. Post once per opening row. Reconcile before enabling live entries. Corrections use linked reversals.|

## Inventory control

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|I01 Stock explorer|As-of date?, warehouse?, bin?, category?, SKU?, status?|Show sellable, reserved, available, held, transit, issued, vendor-held, value and inbound separately. Drill to ledger.|
|I02 Ledger|Item, date range, location?, lot?, serial?|Show opening, signed movements, unit cost, source, running balance and closing. Open source or trace chain.|
|I03 Other receipt|S, source, reason, unit cost, evidence?|Add stock for non-purchase receipts only. Direct supplier deliveries to GRN.|
|I04 Internal issue and return|S, department or employee, purpose, original issue on return|Issue consumables to expense or move reusable material to custody. Return only unreturned quantity at issue cost.|
|I05 Transfer|Origin S, destination warehouse and bin, ship date, expected date?, carrier?|Dispatch moves to transit. Receive partial quantities into destination. Keep shortage in transit until received or written off with reason.|
|I06 Adjustment|S, gain or loss, reason, evidence?, cost for gain|Preview signed delta. Block reducing below reserved quantity. Require explicit confirmation.|
|I07 Physical count|Location, cutoff, item scope, counted base quantities including zero, reason per variance|Freeze selected bins during count. Blind entry → compare → recount or post adjustment → unlock. Cancel releases lock. Blank means uncounted.|
|I08 Lot and serial trace|Item, batch code or serial, manufacture date?, expiry if controlled, certificate?|Show supplier through consumption and shipment. Block expired issues. Suggest earliest eligible expiry. Recall places remaining units on hold and lists affected customers.|
|I09 Replenishment|Warehouse, vendor?, lead days?, target override?|Show projected availability = available + open inbound − unreserved demand. At or below trigger suggest target less projected. Group selected shortages into draft POs.|
|I10 Labels and scanner|Item or lot or serial, barcode type, label dimensions, copies, printer?|Preview QR or Code 128, print PDF, test scan. Unknown codes offer lookup. Prevent duplicate active codes. Provide keyboard fallback.|

## Purchases

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|P01 Purchase order|Supplier, receiving location, expected date, T, linked demand?|Confirm → send PDF → receive in parts → close. Show ordered, accepted and pending. Closing a short order requires reason. No stock change.|
|P02 Goods receipt (GRN)|Supplier, PO if used, supplier slip?, S, unit cost, inspection flag|Default to open PO quantity. Block excess until amended. Receive into inspection hold or accept directly. Prevent duplicate supplier slip for same supplier.|
|P03 Inspection|GRN line, pass quantity, fail quantity, pending quantity, defect reason if failed, evidence?|Sum must equal inspected scope. Release passed stock. Isolate failures. Held quantities cannot be sold. Keep replacement demand open.|
|P04 Purchase bill|Supplier, unique supplier bill number, bill date, accepted receipt lines, T, due date|Match order, receipt and bill. Show rate variance and require reason. Block repeated billing. Post payable only. Route differences to cost variance report.|
|P05 Purchase return|Supplier, receipt, S, rejected or accepted origin, reason, replace or credit|Remove from correct bucket. Reopen demand only once for replacement. For billed returns create a draft vendor credit.|
|P06 Vendor credit|Bill, return if applicable, amount, tax breakdown, supplier note number, application?|Reduce payable or retain supplier credit. Record refund separately. No stock change.|

## Sales and fulfilment

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|S01 Quotation|Customer, validity, T, terms?|Send, accept, decline or expire. Convert accepted lines to order without retyping. Require renewed validity if expired.|
|S02 Sales order|Customer, warehouse, promised date, T, reservation choice|Confirm and reserve available units. Backorder shortage. Show reserved, shipped and open. Cancel remainder releases unused reservations.|
|S03 Backorders and direct supply|Order line, shortage, source warehouse or supplier, route, delivery address for direct supply|Allocate incoming stock or create linked PO. For drop shipment record supplier delivery proof and fulfilled quantity without warehouse receipt or issue. Match supplier bill to proof.|
|S04 Pick and pack|Order, S, picked quantity, package ID, contents, weight?, dimensions?|Pick against allocation, retain reservation, verify serials and print packing slip. Unpack before changing contents.|
|S05 Dispatch and challan|Order or direct customer, S, package?, ship-to, carrier?, vehicle?, tracking?, delivery proof?|Post dispatch once, consume matching reservation, print delivery challan. Record delivery or failed attempt. Failed delivery requires physical return before restocking.|
|S06 Invoice|Customer, unbilled dispatches or service lines, T, due date|Post receivable. Link multiple dispatches. Sell now posts dispatch and invoice atomically. Reprinting or billing an existing dispatch never changes quantity.|
|S07 Sales return|Original dispatch, S, reason, condition, disposition, replacement flag|Cap at dispatched less returned. Verify original serial. Receive to hold, inspect, release or scrap. Replacement creates linked order. Credit only billed quantities.|
|S08 Credit note|Invoice, return if physical, reason, amount, tax split, apply amount?|Reduce outstanding or leave credit. Refund only unused credit. Block duplicate compensation for replacement.|

## Money and expenses

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|F01 Payments and refunds|Party, direction, kind, date, mode, amount, reference?, allocations|Allocate across open bills, invoices or credits. Reject excess allocation. Show unapplied advance separately. Reverse linked allocations before voiding.|
|F02 Expenses|Category, payee, date, amount, tax?, payment mode, receipt?, job?|Post expense. Flag possible duplicate supplier bill. Include production charges once using a linked cost reference.|
|F03 Party statement|Party, role, period, open-only filter?|Show opening, invoices or bills, credits, allocations, advances, due ageing and closing. Export PDF or record settlement.|

## Production

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|W01 Bill of materials|Output SKU, yield, unit, revision, effective date, component items and quantities, expected scrap?, standard labour?|Draft → activate → retire. Reject circular dependencies. Preserve revision on existing jobs.|
|W02 Work order|BOM revision, planned output, warehouse, due date, sales order?|Scale inputs by planned output divided by recipe yield. Show shortages. Release, start, pause, complete or cancel unused work.|
|W03 Material issue|Work order, S, excess reason if above plan|Move raw stock into job custody at issue cost. Allow multiple issues. Return unused material at original cost.|
|W04 Consumption|Work order, issued lines, actual quantities, output run, variance reason?|Move issued value to work in progress (WIP). Prevent consuming more than issued. Link input lots to output runs.|
|W05 Output and costing|Run, finished S, allocated WIP, labour?, overhead?, recoverable scrap value?, rejected quantity?|Receive good units or hold rejects. Transfer allocated cost plus charges less recovered scrap to output. Permit partial runs. Show unit cost and residual WIP.|
|W06 Scrap and closure|Job, scrap SKU and S if recoverable, loss quantity and unit, recovery value, reason|Post recoverable scrap once with output. Record irrecoverable waste separately. Require zero unexplained material, open holds and residual WIP before close.|

## Outsourced job work

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|J01 Outward challan|Processor, operation, input S, expected output SKU and conversion, due date, agreed rate?|Transfer to vendor custody. Print challan and show due quantities. Ownership stays with business.|
|J02 Inward receipt|Outward reference, consumed input equivalent, output S, unused returns, scrap, process loss, charges?, inspection flag|Accept partial deliveries. Reduce vendor custody by reconciled input equivalents. Record processed output, unused returns and scrap separately.|
|J03 Pending and settlement|Vendor?, challan?, due range?, charge bill, loss explanation if relevant|Show pending quantity and overdue days. Match charges once. Close when input equivalents reconcile and charges are recorded or waived.|

## Tools and equipment

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|T01 Asset register|Asset tag, item, serial, location, condition, acquisition date?, warranty?, service interval?|One active asset per serialized tool. Show available, issued, maintenance, lost or retired.|
|T02 Tool issue|Available tag, employee, department, due date, condition out, job?|Move to employee custody. Print slip. Prevent second checkout. Alert when overdue.|
|T03 Return and damage|Issue, returned date, condition in, damage notes?, photo?, loss reason if missing|Return usable tools to stock. Route damage to maintenance. Confirm loss before write-off.|
|T04 Maintenance|Tag, fault, provider?, service date, cost?, next due?, outcome|Block issue during service. Restore only after pass or retire with reason. Preserve service history.|

## Controls and subscription

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|C01 Notifications|Event, threshold or lead days, channel, recipient, frequency|In-app and verified email for low stock, expiry, overdue jobs, tools, payments and renewal. Deduplicate until resolved. Link to action.|
|C02 Automation|Trigger, condition, action, enabled flag|Allow reminders and draft replenishment only. Show last execution and retry errors. No unattended stock edits.|
|C03 Company and tax|Business setup fields, tax codes, effective dates, rates, inclusive flag, registration details|Preserve historical snapshots. Preview local and interstate examples. Block tax invoice if required fields missing.|
|C04 Document settings|Document kind, fiscal prefix, next sequence, logo?, signature?, terms?, paper size|Preview A4 and compact PDF. Prevent number reuse. Mark drafts and reversals clearly.|
|C05 Inventory settings|Module flags, bins, inspection default, expiry rules, count precision, period lock date|Block disabling features with open transactions. Reopening a locked period requires reauthentication and reason.|
|C06 Account security|Owner identity, MFA, recovery codes, session list, new owner email for transfer|Verify current owner and successor. Switch access atomically, revoke old sessions and log event. Never create a second active admin.|
|C07 Plan and checkout|Cycle, billing details, coupon?, tax, payment method via provider, renewal consent|Show usage, total, renewal date and receipt history. Activate only after verified provider confirmation. Offer retry, cancel at term and reactivate.|
|C08 Data and audit|Entity, period, format, actor?, action?, source ID?, deletion request?|Export CSV/XLSX and files. Show before and after, reason and timestamp. Confirm deletion with reauthentication and disclose retention date.|
|C09 Help and support|Subject, category, description, files?, temporary access consent?|Track ticket, replies and resolution. Show scope and expiry for support access. Owner can revoke immediately.|

## Internal platform console

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|O01 Overview and companies|Period, company ID?, plan status?, usage band?|Show trial conversion, active accounts, churn, recurring revenue, storage and failures. Company detail defaults to metadata only.|
|O02 Subscription operations|Company, provider reference, event ID, status, amount, reason for manual change|Reconcile payment events, retry sync, record authorized refund and audit changes. Never edit customer inventory.|
|O03 Offers|Code, discount, eligibility, start, end, redemption cap|Validate scope and expiry at checkout. Prevent reuse beyond limit. Preserve applied terms.|
|O04 Support desk|Ticket, assignee, status, reply, consent scope and expiry|Use named staff MFA. Restrict diagnostics to consented read-only scope. Record every access.|
|O05 Health and audit|Service, time window, severity, job ID?, operator?|Show queue delays, failed imports, backup age and restore tests. Retry safe jobs only. Redact secrets and customer content.|

## Reports and exports

|Screen|Fields and filters|Actions and rules|
|---|---|---|
|R01 Report centre|Report, date range or as-of date, warehouse?, item?, category?, party?, status?|Save filters, drill into source, export PDF or XLSX. Show generated time, units and applied filters. Never sum incompatible units.|
|R02 Stock and valuation|SKU, bin, lot, opening, inward, outward, closing, average cost, value|Offer stock summary, movement, ledger, warehouse comparison, physical variance and valuation. Separate custody stock from on-site totals.|
|R03 Ageing and demand|Last issue, days idle, receipt age bands, demand, available, target|Low, zero, slow and dead stock views. Default dead threshold 90 days without issue for positive stock. Use oldest receipts first for age analysis only.|
|R04 Trade and margin|Party, document, ordered, fulfilled, returned, net amount, tax, cost, margin|Purchase and sales registers, returns, pending orders, supplier timeliness, gross margin, expenses and dues. Margin uses net sales excluding tax less matched cost.|
|R05 Factory and custody|Job, vendor, planned, actual, output, loss, scrap, cost, pending, due|BOM variance, consumption, production cost, WIP, scrap, overdue job work, issued tools and maintenance history.|
|R06 Trace and exceptions|Lot or serial, expiry, source, destination, variance, actor|Expiry, recall, damaged goods, bill price differences, adjustment log and reversal history.|

## End to end acceptance scenarios

Run each case in an isolated company. Quantities are in base units unless specified. QA must check the document links, ledger, report and dashboard after each post.

## Workflow tests

|Test|Path|Expected result|
|---|---|---|
|X01 First day|A01–A05 → M06 → M11–M12 → I01|Import 100 rods at 14.8 kg per rod and ₹60/kg. Expect 1,480 kg worth ₹88,800. Repeating the import adds zero. An unknown unit identifies the failed row.|
|X02 Purchase to payment|I09 → P01–P04 → F01|Order 100. Receive 60, pass 55, reject 5. Sellable 55, held 5. Return rejects for replacement. Receive 45 good. Bill 100 at ₹10 before tax. Pay ₹600 against ₹1,000 with zero test tax. Due ₹400.|
|X03 Sale to collection|S01 → S02 → S04–S06 → F01|Start 12, reserve 10, dispatch 6. On hand 6, reserved 4, available 2. Invoice 6 and collect payment. Stock stays 6. Cancel remaining 4 to make 6 available.|
|X04 Short supply|S02 → S03 → P01 → P02 → S05|Order 8 against 5 available. Reserve 5, show 3 backordered. Receive and allocate 3, dispatch 8. Closing available zero. Direct supply route changes no warehouse balance.|
|X05 Return and refund|S07 → P03 inspection logic → S08 → F01|Return 2 from a paid dispatch of 6. Release 1 and scrap 1. Sellable increases by 1. Credit and refund 2 if approved. Reject another return of 5.|
|X06 Transfer and count|I05 → I07 → I02|Send 20 from A, receive 18 in B. Company quantity unchanged with 2 in transit. Receive final 2. Count 19 in B and confirm loss of 1. Verify company total falls by 1.|
|X07 Build finished goods|W01–W06 → R05|Issue 12 kg at ₹60. Return 2 kg, consume 10 kg. Add ₹100 labour and recover ₹20 scrap. Two finished units carry ₹340 each. Scrap carries ₹20. WIP ends at zero.|
|X08 Outside processing|J01–J03 → P04 → F01|Send 500 kg. Receive 450 kg equivalent, 30 kg scrap and document 10 kg loss. Remaining 10 kg blocks closure. Receive unused 10 kg and settle charge. Do not add vendor charges twice.|
|X09 Tool lifecycle|M10 → T01–T04|Issue drill to employee, reject duplicate issue, return damaged, service and pass. Tag becomes available once. Employee never signs in.|
|X10 Renewal failure|C07 → O02 → C07|Trial expiry without payment enters read-only. Paid renewal failure gets proposed 7-day grace then read-only. Permit export and payment. Verified retry restores access once, even on repeated callback.|

## Ledger and reliability contract

**Single source of stock.** Maintain an append-only movement journal keyed by company, document, line, item, location, condition, tracking ID and posting sequence. Store entered and base units, signed quantity, value, timestamp and reversal link. Update balances, reservations, document states and journal in one database transaction. Use a unique request key. Concurrent attempts to sell the last unit must produce one success and one clear shortage.

**Balance definitions.** Available = sellable on hand less active reservations. On-site physical = sellable plus held plus other on-site custody, each unit counted once. Owned inventory also includes off-site custody and transit. Consumed WIP is a value account. Do not also count consumed inputs as raw stock. Purchase orders, quotations, invoices and payments never move physical stock.

**Valuation.** Use company-wide moving weighted average per SKU. Divide prior carrying value plus incoming value by total units after receipt. Internal moves preserve value. Issue at current cost, restore sales returns at original issue cost and record supplier price differences separately. Keep six decimals internally for costs and quantities, enforce unit precision, display INR to two decimals. Block retroactive reordering of cost history. Store supplier document date separately from posting time.

**Corrections.** Draft → confirmed where applicable → partial → complete or closed short. Derive payment status separately. Posted records cannot be deleted. Require reason and preview for reversal. Block if dependent postings exist and link to them in reverse order. Use linked returns and credits for real-world reversals. Never silently change a closed period.

**Privacy and recovery.** Derive company access from authenticated membership on every query, file and background job. Test foreign IDs, exports and signed downloads across two companies. Encrypt transport and storage. Require MFA for staff. Proposed recovery targets are 15 minutes maximum data loss and four hours to restore. Test quarterly. Confirm contractual retention and deletion windows before onboarding live customers.

**Usability targets.** Test keyboard scanner and phone camera at 360 px and desktop at 1280 px. Use labelled inputs, visible focus, text status labels and accessible errors. With 10,000 SKUs target 95th percentile search under one second and posting under two seconds on a stable connection. Queue exports with progress and retry. After a timeout check the original request before resubmitting.

## Release decisions

**Pilot first.** Deliver A, M, I, P, S, F, C, O and R with the shortest purchase and sale paths first. Include W and J before launching to manufacturers and T before promising equipment tracking. Hide unavailable features. Require all applicable scenarios, a successful restore, two-company isolation tests and zero unexplained ledger differences before launch.

**Proposed success measures.** In a ten-business pilot, at least eight owners should post their first receipt without assistance within 15 minutes of setup. Target a repeat single-item receipt in under 45 seconds. Track completion, time, failed scans, reversals and weekly active companies without logging sensitive line details.

**Scope boundaries.** This design follows familiar Zoho Inventory document flows and adds industrial requirements. It does not claim full Zoho parity. Defer marketplace sync, shipping-rate shopping, customer portals, Tally or Zoho sync, unrestricted custom functions, advanced production scheduling, multi-user approvals and full accounting. Validate GST documents, tax rounding, credit notes, job-work challans, e-invoicing and e-way bill obligations with an Indian tax professional before enabling regulated use. No statutory filing is included.

**Benchmark sources.** [Zoho Inventory features](https://www.zoho.com/inventory/features/) · [Help centre](https://www.zoho.com/inventory/help/) · [Pricing](https://www.zoho.com/inventory/pricing/) · [API limits](https://www.zoho.com/inventory/api/v1/introduction/). Screen IDs, prices for this product, business rules and targets are proposed design decisions.
