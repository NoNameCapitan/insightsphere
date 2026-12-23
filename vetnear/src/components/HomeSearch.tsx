"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KYIV_ID } from "@/lib/cities";
import { useSelectedCity } from "@/lib/cities/selection";
import { suggestBranches, type BranchEntry } from "@/lib/directorySearch";
import styles from "./Home.module.css";

export function HomeSearch({ entries }: { entries: BranchEntry[] }) {
  const [city] = useSelectedCity();
  const [value, setValue] = useState("");
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const options = open && (!city || city.id === KYIV_ID) ? suggestBranches(entries, value) : [];
  const expanded = options.length > 0;
  function close() { setOpen(false); setActive(-1); }
  function visit(entry: BranchEntry) {
    close();
    router.push(`/place/${entry.slug}`);
  }

  return (
    <form role="search" aria-label="Пошук закладів" method="get" action="/nearby" className={styles.search}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      <label className="sr-only" htmlFor="home-query">Пошук закладу за назвою чи адресою</label>
      <input id="home-query" type="search" name="q" autoComplete="off" enterKeyHint="search"
        role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls="home-options"
        aria-activedescendant={options[active] ? `suggestion-${active}` : undefined}
        placeholder="Назва або вулиця…" onFocus={event => { setValue(event.target.value); setOpen(true); }}
        onChange={event => { setValue(event.target.value); setOpen(true); setActive(-1); }}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (expanded && event.key === "Escape") { event.preventDefault(); close(); }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            setOpen(true);
            if (!expanded) return;
            event.preventDefault();
            const next = event.key === "ArrowDown" ? (active + 1) % options.length : active <= 0 ? options.length - 1 : active - 1;
            setActive(next);
            document.getElementById(`suggestion-${next}`)?.scrollIntoView({ block: "nearest" });
          }
          if (event.key === "Enter" && options[active]) { event.preventDefault(); visit(options[active]); }
        }} />
      <button type="submit" data-key="enamel">Знайти <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h15m-6-6 6 6-6 6" /></svg></button>
      <ul className={styles.suggestions} id="home-options" role="listbox" aria-label="Філії основної бази Києва" hidden={!expanded}>
        {options.map((entry, index) => <li key={entry.slug} role="option" id={`suggestion-${index}`} aria-selected={active === index}
          onMouseDown={event => event.preventDefault()} onClick={() => visit(entry)}>
          <strong>{entry.name}</strong><span>{entry.address}</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 16 16 4M5 4h11v11" />
          </svg>
        </li>)}
      </ul>
    </form>
  );
}
