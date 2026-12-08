import {describe,expect,it} from "vitest";
import {DEMO_EVENTS,filterEvents,normaliseEonetEvent,normaliseUsgsFeature} from "../lib/events";
describe("NEXUS EARTH event utilities",()=>{
 it("returns all records for all categories",()=>expect(filterEvents(DEMO_EVENTS,"all")).toHaveLength(DEMO_EVENTS.length));
 it("filters by category",()=>expect(filterEvents(DEMO_EVENTS,"floods").every(e=>e.category==="floods")).toBe(true));
 it("normalises the latest valid EONET geometry",()=>{
  const event=normaliseEonetEvent({id:"E1",title:"Test fire",categories:[{id:"wildfires",title:"Wildfires"}],sources:[{url:"https://example.org"}],geometry:[{date:"2026-01-01",coordinates:[-120,39]},{date:"2026-01-02",coordinates:[-121,40]}]});
  expect(event?.longitude).toBe(-121);expect(event?.latitude).toBe(40);expect(event?.source).toBe("NASA EONET");
 });
 it("rejects invalid or missing coordinates",()=>{expect(normaliseEonetEvent({id:"E2",geometry:[]})).toBeNull();expect(normaliseEonetEvent({id:"E3",geometry:[{coordinates:[500,120]}]})).toBeNull();expect(normaliseEonetEvent({id:"E5",geometry:[null]})).toBeNull()});

 it("rejects non-HTTP event source links",()=>{
  const event=normaliseEonetEvent({
   id:"E4",title:"Unsafe link",categories:[{id:"wildfires",title:"Wildfires"}],
   sources:[{url:"javascript:alert(1)"}],
   geometry:[{type:"Point",date:"2026-01-02T00:00:00Z",coordinates:[-121,40]}]
  });
  expect(event?.url).toBeUndefined();
 });

 it("rejects unsafe USGS links and out-of-range timestamps",()=>{
  const event=normaliseUsgsFeature({
   id:"usgs-unsafe",
   properties:{title:"Test earthquake",time:Number.MAX_VALUE,mag:3.2,url:"javascript:alert(1)"},
   geometry:{type:"Point",coordinates:[-121,40,1]}
  });
  expect(event?.date).toBe("");
  expect(event?.url).toBeUndefined();
 });

 it("rejects insecure HTTP and credential-bearing source links",()=>{
  const insecure=normaliseEonetEvent({
   id:"E6",title:"Insecure link",sources:[{url:"http://example.org"}],
   geometry:[{type:"Point",date:"2026-01-02T00:00:00Z",coordinates:[-121,40]}]
  });
  const credentials=normaliseEonetEvent({
   id:"E7",title:"Credential link",sources:[{url:"https://user:pass@example.org"}],
   geometry:[{type:"Point",date:"2026-01-02T00:00:00Z",coordinates:[-121,40]}]
  });
  expect(insecure?.url).toBeUndefined();
  expect(credentials?.url).toBeUndefined();
 });

});