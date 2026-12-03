"use client";
import {useEffect,useRef} from "react";
import type {EarthEvent} from "@/lib/types";
type Props={events:EarthEvent[];selectedId:string|null;onSelect:(event:EarthEvent)=>void};
const colors:Record<string,string>={wildfires:"#ff8a4c",severeStorms:"#a78bfa",volcanoes:"#fb7185",floods:"#38bdf8",seaLakeIce:"#bae6fd",earthquakes:"#facc15"};
export default function EarthGlobe({events,selectedId,onSelect}:Props){
  const host=useRef<HTMLDivElement>(null); const globe=useRef<any>(null); const callback=useRef(onSelect);
  callback.current=onSelect;
  useEffect(()=>{
    let instance:any; let observer:ResizeObserver|undefined; let disposed=false;
    import("globe.gl").then(({default:Globe})=>{
      if(disposed||!host.current)return;
      instance=new Globe(host.current);
      instance
        .backgroundColor("rgba(0,0,0,0)")
        .showAtmosphere(true)
        .atmosphereColor("#48a8ff")
        .atmosphereAltitude(0.19)
        .globeImageUrl("https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg")
        .bumpImageUrl("https://unpkg.com/three-globe/example/img/earth-topology.png")
        .pointsData(events)
        .pointLat((d:any)=>d.latitude)
        .pointLng((d:any)=>d.longitude)
        .pointAltitude((d:any)=>d.id === selectedId ? 0.16 : 0.075)
        .pointRadius((d:any)=>d.id === selectedId ? 0.48 : 0.25)
        .pointColor((d:any)=>d.id===selectedId?"#fff":(colors[d.category]??"#5eead4"))
        .pointLabel((d:any)=>`${escapeHtml(String(d.title))}<br/>${escapeHtml(String(d.categoryTitle))} · ${escapeHtml(String(d.source))}`)
        .onPointClick((d:EarthEvent)=>callback.current(d));
      instance.pointOfView({lat:15,lng:5,altitude:2.25},0);
      instance.controls().autoRotate=true;instance.controls().autoRotateSpeed=.22;instance.controls().enableDamping=true;
      globe.current=instance;
      observer=new ResizeObserver(([entry])=>{if(entry&&instance)instance.width(entry.contentRect.width).height(entry.contentRect.height)});
      observer.observe(host.current);
    }).catch(error=>console.error("Globe initialisation failed",error));
    const focus=(event:Event)=>{const detail=(event as CustomEvent<EarthEvent>).detail;if(globe.current&&detail)globe.current.pointOfView({lat:detail.latitude,lng:detail.longitude,altitude:1.25},1000)};
    window.addEventListener("nexus-focus",focus);
    return()=>{disposed=true;window.removeEventListener("nexus-focus",focus);observer?.disconnect();instance?._destructor?.();globe.current=null};
    // Globe is mounted once; points and selection update in the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  useEffect(()=>{globe.current?.pointsData(events)},[events]);
  useEffect(()=>{if(globe.current){globe.current.pointAltitude((d:any)=>d.id === selectedId ? 0.16 : 0.075);globe.current.pointRadius((d:any)=>d.id === selectedId ? 0.48 : 0.25);globe.current.pointColor((d:any)=>d.id===selectedId?"#fff":(colors[d.category]??"#5eead4"))}},[selectedId]);
  return <div className="globe-host" ref={host} aria-label="Interactive three-dimensional Earth globe"/>;
}
function escapeHtml(value:string):string {
  const entities:Record<string,string> = {
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  };
  return value.replace(/[&<>"']/g,char=>entities[char] ?? char);
}
