import { parse } from "csv-parse/sync";

export interface FactoryProduct {
  id: string;
  category: string;
  name: string;
  spec: string;
  use: string;
  check: string;
}

const CSV_SOURCE = `Catalog ID,Category,Product,Example specification,Typical use,Check before purchase
F001,Machine tools,CNC lathe,200 mm chuck,Turn shafts,Maximum turning length
F002,Machine tools,Vertical machining center,3 axes,Mill housings,Axis travel
F003,Machine tools,Drill press,25 mm drilling capacity in steel,Drill brackets,Spindle taper
F004,Machine tools,Band saw,250 mm round capacity,Cut bar stock,Blade speed range
F005,Machine tools,Surface grinder,150 × 450 mm table,Finish flat faces,Grinding tolerance
F006,Machine tools,Press brake,100 tonne-force,Bend sheet metal,Bending length
F007,Machine tools,Guillotine shear,6 mm mild steel,Cut sheet blanks,Sheet width
F008,Machine tools,Hydraulic press,30 tonne-force,Fit bearings,Ram stroke
F009,Machine tools,Bench grinder,200 mm wheels,Deburr small parts,Wheel speed rating
F010,Machine tools,Laser cutter,2 kW fiber laser,Profile metal sheets,Material and thickness limits
F011,Power transmission,Induction motor,"5.5 kW, 4 poles",Drive pumps,Supply voltage and frequency
F012,Power transmission,Helical gearbox,20:1 reduction,Reduce conveyor speed,Output torque
F013,Power transmission,Jaw coupling,25 mm bores,Connect drive shafts,Allowable misalignment
F014,Power transmission,Ball bearing,"6205, 25 mm bore",Support rotating shafts,Radial load rating
F015,Power transmission,Pillow block,30 mm bore,Support conveyor rollers,Bolt spacing
F016,Power transmission,V-belt,B section,Drive fans,Pitch length
F017,Power transmission,Roller chain,"ANSI 40, single strand",Transmit motion,Working load
F018,Power transmission,Sprocket,"ANSI 40, 20 teeth",Drive roller chain,Shaft bore
F019,Power transmission,Timing pulley,"5 mm pitch, 24 teeth",Synchronize motion,Belt tooth profile
F020,Power transmission,Linear guide,20 mm rail,Guide machine slides,Carriage load rating
F021,Electrical equipment,Circuit breaker,"3 poles, 32 A",Protect feeder circuits,Breaking capacity
F022,Electrical equipment,Contactor,"18 A AC-3, 24 V DC coil",Switch motors,Motor voltage
F023,Electrical equipment,Overload relay,12–18 A adjustable,Protect motors from overload,Trip class
F024,Electrical equipment,Variable frequency drive,"5.5 kW, 400 V class",Regulate motor speed,Rated output current
F025,Electrical equipment,DC power supply,"24 V DC, 10 A",Power control circuits,Input voltage range
F026,Electrical equipment,Control transformer,"400 V to 110 V, 500 VA",Supply control voltage,Inrush capacity
F027,Electrical equipment,Terminal block,"2.5 mm², DIN rail",Connect panel wiring,Rated current
F028,Electrical equipment,Electrical enclosure,"IP65, steel",House control gear,Heat dissipation
F029,Electrical equipment,Cable gland,M20 × 1.5 thread,Seal cable entries,Cable diameter range
F030,Electrical equipment,LED high bay,"150 W, 21000 lm",Light production halls,Beam angle
F031,Automation,Programmable logic controller,"16 inputs, 12 outputs",Sequence machinery,Output type
F032,Automation,Operator touchscreen,"7 inch, Ethernet",Display machine settings,PLC protocol
F033,Automation,Inductive sensor,"M18, 8 mm nominal range",Detect metal parts,Target material
F034,Automation,Photoelectric sensor,"Through-beam, 5 m",Count cartons,Response time
F035,Automation,Rotary encoder,1024 pulses per revolution,Measure shaft movement,Signal format
F036,Automation,Limit switch,"Roller lever, IP67",Detect end positions,Actuation force
F037,Automation,Temperature probe,"Pt100, three-wire",Monitor tank temperature,Probe length
F038,Automation,Pressure transmitter,"0 to 10 bar, 4–20 mA",Monitor air pressure,Process connection
F039,Automation,Load cell,"500 kg, shear beam",Weigh batches,Mounting geometry
F040,Automation,Servo motor,"750 W, 3000 rpm",Position indexing tables,Drive compatibility
F041,Compressed air,Screw compressor,"15 kW, 8 bar",Supply plant air,Free air delivery
F042,Compressed air,Air receiver,"500 L, 11 bar rated",Buffer air demand,Pressure vessel certification
F043,Compressed air,Refrigerated dryer,3 °C pressure dew point,Reduce line moisture,Flow at inlet conditions
F044,Compressed air,Air filter,5 µm element,Remove particles,Pressure drop
F045,Compressed air,Pressure regulator,0.5 to 8 bar outlet,Set tool pressure,Maximum inlet pressure
F046,Compressed air,Pneumatic cylinder,"50 mm bore, 100 mm stroke",Push workpieces,Force at line pressure
F047,Compressed air,Directional valve,"5/2, 24 V DC",Reverse cylinder travel,Flow capacity
F048,Compressed air,Air tubing,"8 mm OD, polyurethane",Connect actuators,Pressure at operating temperature
F049,Compressed air,Vacuum ejector,1 mm nozzle,Generate pick-up vacuum,Air consumption
F050,Compressed air,Suction cup,"50 mm diameter, silicone",Lift smooth parts,Holding force on actual surface
F051,Pumps and piping,Centrifugal pump,20 m³/h at 25 m head,Circulate water,Available suction head
F052,Pumps and piping,Gear pump,15 L/min at 10 bar,Transfer oil,Fluid viscosity
F053,Pumps and piping,Diaphragm pump,"1 inch ports, air operated",Transfer slurry,Maximum particle size
F054,Pumps and piping,Metering pump,5 L/h at 5 bar,Dose additives,Wetted material compatibility
F055,Pumps and piping,Ball valve,"DN25, stainless steel",Isolate liquid lines,Pressure and temperature rating
F056,Pumps and piping,Butterfly valve,"DN100, wafer body",Control cooling water flow,Seat material
F057,Pumps and piping,Check valve,"DN50, swing type",Prevent reverse flow,Installation orientation
F058,Pumps and piping,Y-strainer,"DN40, 500 µm screen",Trap pipe debris,Clean pressure drop
F059,Pumps and piping,Flowmeter,"DN50, electromagnetic",Measure water flow,Minimum conductivity
F060,Pumps and piping,Plate heat exchanger,"316 stainless plates, 10 m²",Cool process water,Required thermal duty
F061,Material handling,Forklift,2.5 t at 500 mm load center,Move pallets,Capacity at lift height
F062,Material handling,Hand pallet truck,"2 t, 1150 mm forks",Transfer pallets on level floors,Pallet opening dimensions
F063,Material handling,Electric stacker,"1.2 t nominal, 3 m lift",Stack pallet loads,Residual capacity
F064,Material handling,Chain hoist,"1 t working load limit, 3 m lift",Raise machine parts,Suspension rating
F065,Material handling,Web sling,"2 t vertical rating, polyester",Rig loads,Hitch and angle rating
F066,Material handling,Belt conveyor,"600 mm wide, 0.5 m/s",Move cartons,Load per meter
F067,Material handling,Gravity roller conveyor,"50 mm rollers, 75 mm pitch",Feed packing stations,Smallest carton length
F068,Material handling,Scissor lift table,500 kg rated load,Position assembly bins,Raised height
F069,Material handling,Platform trolley,300 kg capacity,Move components,Caster suitability
F070,Material handling,Pallet rack,2700 mm beam span,Store palletized goods,Approved bay load
F071,Welding and fabrication,MIG welder,250 A maximum,Join steel frames,Duty cycle at required current
F072,Welding and fabrication,TIG welder,200 A AC/DC,Weld aluminum parts,Cooling requirements
F073,Welding and fabrication,Spot welder,25 kVA,Join overlapping sheets,Sheet stack capacity
F074,Welding and fabrication,Plasma cutter,60 A output,Cut conductive metals,Rated clean cut thickness
F075,Welding and fabrication,Welding wire,"ER70S-6, 1 mm",Weld mild steel,Shielding gas
F076,Welding and fabrication,Stick electrode,"E7018, 3.2 mm",Weld structural steel,Storage requirements
F077,Welding and fabrication,Welding positioner,300 kg nominal,Rotate parts during welding,Permitted eccentric load
F078,Welding and fabrication,Fume extractor,150 mm extraction arm,Capture welding fumes,Capture airflow at hood
F079,Welding and fabrication,Angle grinder,"125 mm disc, 1100 W",Dress welds,Disc speed rating
F080,Welding and fabrication,Welding table,16 mm fixture holes,Align fabrications,Flatness tolerance
F081,Inspection and maintenance,Digital caliper,"0 to 150 mm, 0.01 mm resolution",Check part dimensions,Measurement accuracy
F082,Inspection and maintenance,Outside micrometer,"0 to 25 mm, 0.001 mm resolution",Measure shaft diameter,Calibration status
F083,Inspection and maintenance,Dial indicator,"10 mm travel, 0.01 mm divisions",Check runout,Mounting stem size
F084,Inspection and maintenance,Torque wrench,40 to 200 N·m,Tighten bolts,Calibration range
F085,Inspection and maintenance,Digital multimeter,CAT III 600 V,Test electrical circuits,Meter and lead ratings
F086,Inspection and maintenance,Thermal camera,256 × 192 pixels,Locate hot bearings,Temperature range
F087,Inspection and maintenance,Vibration meter,RMS velocity in mm/s,Track machine vibration,Frequency bandwidth
F088,Inspection and maintenance,Grease gun,400 g cartridge,Lubricate bearings,Grease compatibility
F089,Inspection and maintenance,Bearing puller,"Three jaws, 150 mm spread",Remove bearings,Reach and pulling force
F090,Inspection and maintenance,Borescope,"5.5 mm probe, 1 m cable",Inspect internal cavities,Focus distance
F091,Workplace safety,Safety glasses,"Clear polycarbonate, side shields",Protect against flying chips,Impact certification
F092,Workplace safety,Face shield,Full-length clear visor,Supplement eye protection during grinding,Impact rating
F093,Workplace safety,Ear defenders,SNR 30 dB,Reduce noise exposure,Fit and required attenuation
F094,Workplace safety,Cut-resistant gloves,EN 388 cut level D,Handle sharp sheet edges,Grip and entanglement hazards
F095,Workplace safety,Safety boots,200 J protective toe,Protect feet from falling parts,Sole suitability
F096,Workplace safety,Welding helmet,"Auto-darkening, shades 9 to 13",Shield eyes during arc welding,Shade for welding process
F097,Workplace safety,Lockout padlock,"38 mm shackle, keyed different",Secure energy isolation points,Fit with isolation device
F098,Workplace safety,Emergency stop button,"40 mm latching head, two NC contacts",Initiate an emergency stop,Safety circuit compatibility
F099,Workplace safety,Safety light curtain,"Type 4, 14 mm resolution",Detect entry into hazardous areas,Safety distance based on stopping time
F100,Workplace safety,Eyewash station,"Plumbed, hands-free valve",Flush exposed eyes,Required flow and duration`;

export const FACTORY_PRODUCTS: FactoryProduct[] = (
  parse(CSV_SOURCE, { columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[]
).map((row) => ({
  id: row["Catalog ID"] ?? "",
  category: row["Category"] ?? "",
  name: row["Product"] ?? "",
  spec: row["Example specification"] ?? "",
  use: row["Typical use"] ?? "",
  check: row["Check before purchase"] ?? "",
}));

export const FACTORY_PRODUCT_SKUS = FACTORY_PRODUCTS.map((p) => p.id);
export const FACTORY_CATEGORIES = [...new Set(FACTORY_PRODUCTS.map((p) => p.category))];
