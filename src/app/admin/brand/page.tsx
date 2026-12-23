"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, ImageOff } from "lucide-react";
import { AnswerShape } from "@/components/AnswerShape";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { JoinStage, PinBoxesPicture } from "@/components/live/JoinStage";
import { Podium, ToyFilter } from "@/components/ui/Toys";
import { applyIcon, isSchoolAdmin, type JoinLook, ownBrand, SchoolBrand, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { LoadingState, PageHeader } from "@/components/ui/States";

type Kind = "logo" | "icon" | "terms" | "background";

const FILES: { kind: Kind; title: string; hint: string; accept: string }[] = [
  { kind: "logo", title: "Logo", hint: "PNG, JPG or WebP, up to 1 MB. A wide logo on a clear background looks best.", accept: "image/png,image/jpeg,image/webp" },
  { kind: "icon", title: "Browser icon", hint: "PNG or ICO, up to 256 KB. Square, at least 64 × 64 pixels.", accept: "image/png,image/x-icon,.ico" },
  { kind: "terms", title: "Terms and conditions", hint: "PDF, up to 5 MB. Linked at the bottom of every page.", accept: "application/pdf" },
  { kind: "background", title: "Game background", hint: "PNG or JPG, up to 2 MB. Shown behind live game screens, under a dark layer so the words stay easy to read. A wide picture works best.", accept: "image/png,image/jpeg" },
];

const JOIN_LOOKS: { look: JoinLook; name: string; hint: string }[] = [
  { look: "SIDE_PANEL", name: "Side panel", hint: "Clean and tidy. The form sits beside the characters." },
  { look: "CENTRE_STAGE", name: "Centre stage", hint: "More playful. Good for younger students." },
];

/** Defaults shown until the school picks its own: IS Quiz's blue, navy and amber. */
// Same as the defaults in theme/tokens.css (#0b66e4 keeps white button text at WCAG AA).
const DEFAULTS = { primary: "#0b66e4", secondary: "#001b47", accent: "#f28c28" };

/** Brand settings: the school admin's own logo, browser icon, colours and terms. */
export default function BrandPage() {
  return (
    <AppFrame>
      <Brand />
    </AppFrame>
  );
}

function Brand() {
  const say = useSay();
  const me = useMe();
  const [brand, setBrand] = useState<SchoolBrand | null>(null);
  const [colors, setColors] = useState(DEFAULTS);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    api<SchoolBrand>("/api/v1/admin/brand")
      .then((b) => {
        setBrand(b);
        setColors({ ...DEFAULTS, ...b.colors });
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your brand settings."));
  }, []);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("Brand settings are for your school's IS Quiz admins.")}</div>;
  }

  async function run(label: string, work: () => Promise<SchoolBrand>, done: string) {
    setBusy(label);
    setError(null);
    setSaved(null);
    try {
      const b = await work();
      setBrand(b);
      applyIcon(b.iconUrl);
      setSaved(done);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save that. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function upload(kind: Kind, file: File) {
    const body = new FormData();
    body.append("file", file);
    void run(kind, () => api<SchoolBrand>("/api/v1/admin/brand/" + kind, { method: "POST", body }),
      FILES.find((f) => f.kind === kind)!.title + " saved. Everyone sees it on their next page.");
  }

  function remove(kind: Kind) {
    void run(kind, () => api<SchoolBrand>("/api/v1/admin/brand/" + kind, { method: "DELETE" }),
      FILES.find((f) => f.kind === kind)!.title + " removed.");
  }

  function saveColors() {
    void run("colors", () => api<SchoolBrand>("/api/v1/admin/brand/colors", { method: "PUT", body: colors }),
      "Colours saved. Reload the page to see them everywhere.");
  }

  function saveJoinLook(joinLook: JoinLook) {
    void run("join-look", () => api<SchoolBrand>("/api/v1/admin/brand/join-look", { method: "PUT", body: { joinLook } }),
      "Join page look saved. Students see it in your next game.");
  }

  const url = (kind: Kind) => (brand ? { logo: brand.logoUrl, icon: brand.iconUrl, terms: brand.termsUrl, background: brand.backgroundUrl ?? null }[kind] : null);

  return (
    <div className="stack">
      <PageHeader title={say("Brand settings")}
                  description={<>{say("Make IS Quiz look like {name}. Teachers and students see your logo, icon, colours and terms on every page and on your school's sign-in page.", { name: me.school.name })}</>} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {saved && <div className="alert alert-success" role="status">{say.known(saved)}</div>}
      {!brand && !error && <LoadingState rows={5} label={say("Loading brand settings")} />}

      {brand && (
        <div className="brand-grid">
          <div className="stack">
            {FILES.map((f) => (
              <FileCard key={f.kind} title={say.known(f.title)} hint={say.known(f.hint)} accept={f.accept} url={url(f.kind)}
                        kind={f.kind} termsName={brand.termsName} busy={busy === f.kind}
                        onPick={(file) => upload(f.kind, file)} onRemove={() => remove(f.kind)} />
            ))}

            <section className="card stack" aria-labelledby="colours-title">
              <h2 id="colours-title" className="brand-h2">{say("Colours")}</h2>
              <div className="colour-row">
                <Colour label={say("Main colour")} hint={say("Buttons and links")} value={colors.primary}
                        onChange={(v) => setColors({ ...colors, primary: v })} />
                <Colour label={say("Top bar colour")} hint={say("Top bar and headings")} value={colors.secondary}
                        onChange={(v) => setColors({ ...colors, secondary: v })} />
                <Colour label={say("Highlight colour")} hint={say("Badges and highlights")} value={colors.accent}
                        onChange={(v) => setColors({ ...colors, accent: v })} />
              </div>
              <div className="row">
                <button className="btn btn-primary" type="button" onClick={saveColors} disabled={busy !== null}>
                  {busy === "colors" ? say("Saving…") : say("Save colours")}
                </button>
                <button className="btn btn-light" type="button" onClick={() => setColors(DEFAULTS)} disabled={busy !== null}>{say("Back to IS Quiz colours")}</button>
              </div>
            </section>

            <JoinLookCard saved={brand.joinLook ?? "SIDE_PANEL"} busy={busy !== null} saving={busy === "join-look"} onSave={saveJoinLook} />
          </div>

          <Preview name={me.school.name} logoUrl={brand.logoUrl} colors={colors} backgroundUrl={brand.backgroundUrl ?? null} />
        </div>
      )}
    </div>
  );
}

function FileCard(props: {
  title: string; hint: string; accept: string; url: string | null | undefined; kind: Kind; termsName: string | null;
  busy: boolean; onPick: (f: File) => void; onRemove: () => void;
}) {
  const say = useSay();
  const input = useRef<HTMLInputElement>(null);
  return (
    <section className="card brand-file">
      <div className="brand-thumb" aria-hidden="true">
        {props.url && props.kind !== "terms" ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={props.url} alt="" />
        ) : (
          props.kind === "terms" ? <FileText /> : <ImageOff />
        )}
      </div>
      <div className="brand-file-text">
        <h2 className="brand-h2">{say.known(props.title)}</h2>
        <p className="hint">{say.known(props.hint)}</p>
        {props.kind === "terms" && props.url && (
          <p><a href={props.url} target="_blank" rel="noopener">{props.termsName ?? say("Terms.pdf")}</a></p>
        )}
      </div>
      <div className="brand-file-actions">
        <input ref={input} type="file" accept={props.accept} hidden
               onChange={(e) => {
                 const file = e.target.files?.[0];
                 e.target.value = "";
                 if (file) props.onPick(file);
               }} />
        <button className="btn btn-primary" type="button" disabled={props.busy} onClick={() => input.current?.click()}>
          {props.busy ? say("Uploading…") : props.url ? say("Replace") : say("Upload")}
        </button>
        {props.url && (
          <button className="btn btn-light" type="button" disabled={props.busy} onClick={props.onRemove}>{say("Remove")}</button>
        )}
      </div>
    </section>
  );
}

function Colour({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (v: string) => void }) {
  const say = useSay();
  const id = "colour-" + label.toLowerCase().replace(/\W+/g, "-");
  return (
    <div className="colour">
      <label htmlFor={id}>{say.known(label)}</label>
      <div className="colour-input">
        <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} />
        <input type="text" aria-label={say("{label} (hex)", { label })} value={value} maxLength={7}
               onChange={(e) => onChange(e.target.value)} />
      </div>
      <p className="hint">{say.known(hint)}</p>
    </div>
  );
}

/** Which of the two looks the school's join page has, each shown as a small picture of the real page. */
function JoinLookCard({ saved, busy, saving, onSave }: { saved: JoinLook; busy: boolean; saving: boolean; onSave: (look: JoinLook) => void }) {
  const say = useSay();
  const me = useMe();
  const [look, setLook] = useState(saved);
  return (
    <section className="card stack" aria-labelledby="join-look-title">
      <h2 id="join-look-title" className="brand-h2">{say("Join page look")}</h2>
      <p className="hint" id="join-look-hint">
        {say("What students see when they join your live games. Your logo and colours are used in both. Someone who isn't signed in sees Side panel until they type the PIN.")}
      </p>
      <ToyFilter />
      <fieldset className="join-looks" aria-labelledby="join-look-title" aria-describedby="join-look-hint">
        {JOIN_LOOKS.map((l) => (
          <label key={l.look} className="join-look">
            <span className="join-look-picture" inert>
              <JoinStage thumb look={l.look} brand={ownBrand(me)} title={say("Join a game")} show={<Podium />}>
                <span className="j-sheet"><PinBoxesPicture /></span>
              </JoinStage>
            </span>
            <span className="join-look-name">
              <input type="radio" name="join-look" value={l.look} checked={look === l.look} onChange={() => setLook(l.look)} />
              {say.known(l.name)}
            </span>
            <span className="hint">{say.known(l.hint)}</span>
          </label>
        ))}
      </fieldset>
      <div className="row">
        <button className="btn btn-primary" type="button" disabled={busy || look === saved} onClick={() => onSave(look)}>
          {saving ? say("Saving…") : say("Save join page look")}
        </button>
      </div>
    </section>
  );
}

/** How the school's pages will look with these colours and this logo. */
function Preview({ name, logoUrl, colors, backgroundUrl }: { name: string; logoUrl: string | null; colors: typeof DEFAULTS; backgroundUrl: string | null }) {
  const say = useSay();
  return (
    <aside className="brand-preview" aria-label={say("Preview")}>
      <p className="muted">{say("Preview")}</p>
      <div className="preview-frame adm-preview"
           style={{ "--adm-primary": colors.primary, "--adm-secondary": colors.secondary, "--adm-accent": colors.accent } as React.CSSProperties}>
        <div className="preview-bar">
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" />
          )}
          <strong>{name}</strong>
        </div>
        <div className="preview-body">
          <h3>{say("Grade 8 · Earth in Space")}</h3>
          <span className="preview-chip">{say("Live now")}</span>
          <div className="preview-answers">
            {["Mercury", "Venus", "Earth", "Mars"].map((a, i) => (
              <div key={a} className={"demo-answer demo-a" + (i + 1)}>
                <AnswerShape index={i} size={18} color="currentColor" />
                <span>{a}</span>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-primary adm-preview-button">{say("Host live game")}</button>
          <p><a href="#" className="adm-preview-link" onClick={(e) => e.preventDefault()}>{say("A link in your colour")}</a></p>
        </div>
      </div>
      {backgroundUrl && (
        <>
          <p className="muted adm-preview-gap">{say("Behind a live game question")}</p>
          <div className="preview-game" style={{ "--gl-background": `url("${backgroundUrl}")` } as React.CSSProperties}>
            <div className="preview-game-card">{say("Which planet is closest to the Sun?")}</div>
          </div>
        </>
      )}
    </aside>
  );
}
