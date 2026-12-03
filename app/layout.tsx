import type {Metadata} from "next";
import type {ReactNode} from "react";
import "./globals.css";
export const metadata:Metadata={title:"NEXUS EARTH | Planetary Intelligence",description:"Explore Earth observation signals, environmental events and geospatial patterns through an interactive 3D planetary intelligence workspace."};
export default function RootLayout({children}:{children:ReactNode}){return <html lang="en"><body>{children}</body></html>}