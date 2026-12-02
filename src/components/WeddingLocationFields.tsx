"use client";

import { useId } from "react";
import { useLang } from "./LangProvider";

const provinces = [
  "Groningen", "Friesland", "Drenthe", "Overijssel", "Flevoland", "Gelderland",
  "Utrecht", "Noord-Holland", "Zuid-Holland", "Zeeland", "Noord-Brabant", "Limburg",
];

export default function WeddingLocationFields({ city, province, onChange }: {
  city: string;
  province: string;
  onChange: (city: string, province: string) => void;
}) {
  const { lang } = useLang();
  const en = lang === "en";
  const cityId = useId();
  const provinceId = useId();
  return (
    <div className="space-y-3">
      <div className="ddp-auth-field">
        <label htmlFor={cityId}>{en ? "Town or city" : "Woonplaats"}</label>
        <input id={cityId} value={city} onChange={event => onChange(event.target.value, province)} maxLength={120} className="ddp-input" />
      </div>
      <div className="ddp-auth-field">
        <label htmlFor={provinceId}>{en ? "Province" : "Provincie"}</label>
        <select id={provinceId} value={province} onChange={event => onChange(city, event.target.value)} className="ddp-select">
          <option value="">{en ? "Choose a province" : "Kies een provincie"}</option>
          {province && !provinces.includes(province) && <option value={province}>{province}</option>}
          {provinces.map(option => <option key={option} value={option}>{option}</option>)}
        </select>
      </div>
    </div>
  );
}
