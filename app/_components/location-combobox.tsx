"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { MapPinIcon } from "./icons";
import {
  GAUTENG_CAMPUS_SUGGESTIONS,
  GAUTENG_LOCATION_SUGGESTIONS,
  GAUTENG_MALL_SUGGESTIONS,
} from "@/lib/locations/gauteng";
import {
  resolveRideAddress,
  resolveRidePlace,
  suggestRidePlaces,
  type RidePlaceSuggestionsState,
} from "@/lib/rides/actions";

type Props = {
  id: string;
  name?: string;
  required?: boolean;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
  accent?: "blue" | "green";
};

export function LocationCombobox({
  id,
  name,
  required = false,
  label,
  value,
  onChange,
  options,
  placeholder,
  accent = "blue",
}: Props) {
  const generatedId = useId();
  const listboxId = `${generatedId}-locations`;
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isResolving, setIsResolving] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(null);
  const [resolutionMessage, setResolutionMessage] = useState<string | null>(null);
  const [placeResult, setPlaceResult] = useState<{
    query: string;
    places: Extract<RidePlaceSuggestionsState, { status: "success" }>["places"];
    error?: string;
  } | null>(null);
  const [searchingQuery, setSearchingQuery] = useState<string | null>(null);
  const searchableOptions = useMemo(() => {
    const uniqueOptions = new Map<string, string>();
    for (const option of [
      ...GAUTENG_LOCATION_SUGGESTIONS,
      ...GAUTENG_CAMPUS_SUGGESTIONS,
      ...GAUTENG_MALL_SUGGESTIONS,
      ...options,
    ]) {
      const location = option.trim();
      if (location) uniqueOptions.set(location.toLocaleLowerCase(), location);
    }
    return [...uniqueOptions.values()].sort((first, second) => first.localeCompare(second));
  }, [options]);
  const query = value.trim().toLocaleLowerCase();
  const filteredOptions = query
    ? searchableOptions.filter((option) => option.toLocaleLowerCase().includes(query))
    : [];
  const placeSuggestions = placeResult?.query === query ? placeResult.places : [];
  const placesError = placeResult?.query === query ? placeResult.error ?? null : null;
  const isSearchingPlaces = searchingQuery === query;

  useEffect(() => {
    if (!isOpen || query.length < 3) return;

    let active = true;
    const timer = window.setTimeout(() => {
      setSearchingQuery(query);
      void (async () => {
        try {
          const result = await suggestRidePlaces(value.trim());
          if (!active) return;
          if (result.status === "success") {
            setPlaceResult({ query, places: result.places });
          } else {
            setPlaceResult({ query, places: [], error: result.message });
          }
        } catch (error) {
          if (!active) return;
          console.error("[location-combobox] Place suggestions failed.", error);
          setPlaceResult({
            query,
            places: [],
            error: "Place search is unavailable. You can still enter a street address.",
          });
        } finally {
          setSearchingQuery((current) => current === query ? null : current);
        }
      })();
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isOpen, query, value]);

  function choose(option: string) {
    onChange(option);
    setResolvedAddress(null);
    setResolutionMessage(null);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  async function choosePlace(placeId: string) {
    if (isResolving) return;
    setIsResolving(true);
    try {
      const result = await resolveRidePlace(placeId);
      if (result.status === "error") {
        setPlaceResult({ query, places: [], error: result.message });
        return;
      }
      onChange(result.address);
      setResolvedAddress(result.address);
      setResolutionMessage("Place selected and confirmed.");
      setIsOpen(false);
      setActiveIndex(-1);
    } finally {
      setIsResolving(false);
    }
  }

  async function findFullAddress() {
    if (isResolving) return;
    setIsResolving(true);
    setResolutionMessage(null);
    try {
      const result = await resolveRideAddress(value);
      if (result.status === "error") {
        setResolvedAddress(null);
        setResolutionMessage(result.message);
        return;
      }
      onChange(result.address);
      setResolvedAddress(result.address);
      setResolutionMessage("Google Maps confirmed this street address.");
      setIsOpen(false);
    } finally {
      setIsResolving(false);
    }
  }

  return (
    <div
      className="relative"
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
          setIsOpen(false);
        }
      }}
    >
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative mt-1">
        <MapPinIcon
          className={`pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 ${
            accent === "green" ? "text-emerald-600" : "text-brand-600"
          }`}
        />
        <input
          type="text"
          id={id}
          name={name}
          required={required}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
          autoComplete="off"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            onChange(event.target.value);
            setResolvedAddress(null);
            setResolutionMessage(null);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIsOpen(true);
              setActiveIndex((index) =>
                Math.min(index + 1, filteredOptions.length + placeSuggestions.length - 1),
              );
            } else if (event.key === "ArrowUp" && isOpen) {
              event.preventDefault();
              setActiveIndex((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && isOpen && activeIndex >= 0) {
              event.preventDefault();
              if (activeIndex < filteredOptions.length) {
                choose(filteredOptions[activeIndex]);
              } else {
                const place = placeSuggestions[activeIndex - filteredOptions.length];
                if (place) void choosePlace(place.placeId);
              }
            } else if (event.key === "Escape") {
              setIsOpen(false);
            }
          }}
          placeholder={placeholder}
          className="block w-full rounded-lg border border-slate-300 py-3 pl-11 pr-12 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        <button
          type="button"
          aria-label={`Show ${label.toLowerCase()} suggestions`}
          aria-expanded={isOpen}
          aria-controls={listboxId}
          onClick={() => {
            setIsOpen((open) => !open);
            setActiveIndex(-1);
          }}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-slate-500 hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-600"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className={`size-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          >
            <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      <button
        type="button"
        onClick={() => void findFullAddress()}
        disabled={isResolving || value.trim().length < 5}
        className="mt-2 text-xs font-semibold text-brand-700 underline underline-offset-2 disabled:cursor-not-allowed disabled:text-slate-400"
      >
        {isResolving ? "Confirming location..." : "Confirm exact address"}
      </button>
      {resolvedAddress && (
        <p className="mt-1 text-sm font-medium text-slate-800" role="status">
          Confirmed address: {resolvedAddress}
        </p>
      )}
      {resolutionMessage && !resolvedAddress && (
        <p className="mt-1 text-sm text-slate-600" role="status">{resolutionMessage}</p>
      )}
      {placesError && (
        <p className="mt-1 text-sm text-amber-800" role="status">{placesError}</p>
      )}
      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
        >
          {filteredOptions.map((option, index) => (
              <button
                key={option}
                id={`${listboxId}-${index}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm ${
                  index === activeIndex
                    ? "bg-brand-50 text-brand-800"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <MapPinIcon className="size-4 shrink-0 text-brand-600" />
                <span className="truncate">{option}</span>
              </button>
          ))}
          {placeSuggestions.map((place, index) => {
            const optionIndex = filteredOptions.length + index;
            return (
              <button
                key={place.placeId}
                id={`${listboxId}-${optionIndex}`}
                type="button"
                role="option"
                aria-selected={optionIndex === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void choosePlace(place.placeId)}
                disabled={isResolving}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm disabled:opacity-60 ${
                  optionIndex === activeIndex
                    ? "bg-brand-50 text-brand-800"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <MapPinIcon className="size-4 shrink-0 text-brand-600" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{place.mainText}</span>
                  {place.secondaryText && (
                    <span className="block truncate text-xs text-slate-500">
                      {place.secondaryText}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
          {isSearchingPlaces && (
            <p className="px-3 py-2 text-xs text-slate-500" role="status">
              Searching Gauteng addresses and places…
            </p>
          )}
          {query.length < 3 && filteredOptions.length === 0 && (
            <p className="px-3 py-3 text-sm text-slate-500">
              Type at least 3 characters to search Gauteng addresses, campuses, businesses, and landmarks.
            </p>
          )}
          {query.length >= 3 &&
            !isSearchingPlaces &&
            !placesError &&
            placeSuggestions.length === 0 &&
            filteredOptions.length === 0 && (
              <p className="px-3 py-3 text-sm text-slate-500">
                No matches found. Try another place or enter a street address.
              </p>
            )}
        </div>
      )}
      <p className="mt-1 text-xs text-slate-500">
        Search addresses, house numbers, university campuses, schools, businesses, shops, and landmarks across Gauteng.
      </p>
    </div>
  );
}
