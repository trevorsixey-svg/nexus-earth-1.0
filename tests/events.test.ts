import {describe,expect,it} from "vitest";
import {DEMO_EVENTS,filterEvents,normaliseEonetEvent,normaliseUsgsFeature} from "../lib/events";
describe("NEXUS EARTH event utilities",()=>{
 it("returns all records for all categories",()=>expect(filterEvents(DEMO_EVENTS,"all")).toHaveLength(DEMO_EVENTS.length));
 it("filters by category",()=>expect(filterEvents(DEMO_EVENTS,"floods").every(e=>e.category==="floods")).toBe(true));
 it("normalises the latest valid EONET geometry",()=>{
  const event=normaliseEonetEvent({id:"E1",title:"Test fire",categories:[{id:"wildfires",title:"Wildfires"}],sources:[{url:"https://example.org"}],geometry:[{date:"2026-01-01",coordinates:[-120,39]},{date:"2026-01-02",coordinates:[-121,40]}]});
  expect(event?.longitude).toBe(-121);expect(event?.latitude).toBe(40);expect(event?.source).toBe("NASA EONET");
 });
 it("rejects invalid or missing coordinates",()=>{expect(normaliseEonetEvent({id:"E2",geometry:[]})).toBeNull();expect(normaliseEonetEvent({id:"E3",geometry:[{coordinates:[500,120]}]})).toBeNull()});
});