"use client";

import dynamic from "next/dynamic";

/*
 * Every part of Globe Trek, fetched when a screen first shows it. The places, the map and the globe are then in no page's
 * first download, and the phone's words are in a file of their own, without the map or the globe.
 */

const loadingBox = () => <div className="gt-loading" aria-busy="true" style={{ minHeight: 220 }} />;

export const TrekSetup = dynamic(() => import("./GlobeTrekSetup").then((m) => m.GlobeTrekSetup), { ssr: false });

export const TrekHost = dynamic(() => import("./GlobeTrek").then((m) => m.TrekHost), { ssr: false, loading: loadingBox });
export const TrekEnd = dynamic(() => import("./GlobeTrek").then((m) => m.TrekEnd), { ssr: false, loading: loadingBox });
export const TrekReport = dynamic(() => import("./GlobeTrek").then((m) => m.TrekReport), { ssr: false, loading: loadingBox });
export const TrekPreview = dynamic(() => import("./GlobeTrek").then((m) => m.TrekPreview), { ssr: false, loading: loadingBox });

export const TrekStep = dynamic(() => import("./GlobeTrekPhone").then((m) => m.TrekStep), { ssr: false });
export const TrekPush = dynamic(() => import("./GlobeTrekPhone").then((m) => m.TrekPush), { ssr: false });
export const TrekStop = dynamic(() => import("./GlobeTrekPhone").then((m) => m.TrekStop), { ssr: false });
export const TrekBeatBar = dynamic(() => import("./GlobeTrekPhone").then((m) => m.TrekBeatBar), { ssr: false });
export const TrekThrough = dynamic(() => import("./GlobeTrekPhone").then((m) => m.TrekThrough), { ssr: false });
export const TrekFinal = dynamic(() => import("./GlobeTrekPhone").then((m) => m.TrekFinal), { ssr: false });

/** Asked for while the class joins, so that nothing is waited for once the 3-2-1 is over. */
export const fetchTrekScreen = () => { import("./GlobeTrek").catch(() => { /* Asked for again when the screen shows it. */ }); };
