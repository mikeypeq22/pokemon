"use client";

import { CheckCircle2, Heart, ImageOff, MapPin, Package, Sparkles, Star, Tag } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { CardInventoryItem } from "@/types/cards";

type CollectionCardProps = {
  item: CardInventoryItem;
};

export function CollectionCard({ item }: CollectionCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const hasImage = Boolean(item.imageUrl) && !imageFailed;
  const name = item.name || "Unnamed card";
  const setLabel = item.setName || item.setId || "Set pending";
  const numberLabel = item.cardNumber ? `#${item.cardNumber}` : "No number";
  const isOwned = item.quantity > 0;
  const cardContent = (
    <article
      className={[
        "group flex h-full flex-col rounded-lg p-2 transition hover:-translate-y-1 hover:shadow-xl",
        isOwned ? "binder-card hover:border-binder-teal" : "binder-card opacity-90 hover:border-slate-500"
      ].join(" ")}
    >
      <div className="relative overflow-hidden rounded-md border border-slate-200 binder-slot">
        <div className="aspect-[63/88]">
          {hasImage ? (
            <img
              alt={name}
              className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
              loading="lazy"
              onError={() => setImageFailed(true)}
              src={item.imageUrl}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-3 text-center text-slate-500">
              <ImageOff aria-hidden="true" className="h-8 w-8 text-binder-teal" />
              <span className="text-xs font-black uppercase leading-5">Image pending</span>
            </div>
          )}
        </div>
        <div className="absolute left-2 top-2 flex max-w-[calc(100%-1rem)] flex-wrap gap-1">
          <IconTextBadge icon={isOwned ? "owned" : "missing"} tone={isOwned ? "teal" : "slate"}>
            {isOwned ? `Qty ${item.quantity}` : "Missing"}
          </IconTextBadge>
          {item.favorite ? <IconBadge label="Favorite" tone="gold" icon="favorite" /> : null}
          {item.forTrade ? <IconBadge label="For trade" tone="red" icon="trade" /> : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-1 py-3">
        <div>
          <h2 className="line-clamp-2 text-sm font-black leading-5 text-binder-ink sm:text-base">{name}</h2>
          <p className="mt-1 line-clamp-1 text-xs font-semibold text-slate-600">{setLabel}</p>
        </div>

        <div className="grid gap-2 text-xs font-semibold text-slate-700">
          <MetaLine icon="number" label={numberLabel} />
          <MetaLine icon="tag" label={item.variant || "Variant pending"} />
          <MetaLine icon="package" label={item.condition || "Condition pending"} />
          <MetaLine icon="location" label={item.location || "Location pending"} />
        </div>
      </div>
    </article>
  );

  const detailHref = getDetailHref(item);

  if (!detailHref) {
    return cardContent;
  }

  return (
    <Link aria-label={`Open ${name}`} className="block h-full" href={detailHref}>
      {cardContent}
    </Link>
  );
}

function getDetailHref(item: CardInventoryItem) {
  if (item.cardId) {
    return `/card/${encodeURIComponent(item.cardId)}`;
  }

  if (item.rowNumber) {
    return `/card/row-${item.rowNumber}`;
  }

  return "";
}

function Badge({ children, tone }: { children: string; tone: "gold" | "red" | "slate" | "teal" }) {
  const toneClass = {
    gold: "bg-binder-gold text-binder-ink",
    red: "bg-binder-red text-white",
    slate: "bg-slate-800 text-white",
    teal: "bg-binder-teal text-white"
  }[tone];

  return <span className={`rounded-full px-2 py-1 text-[11px] font-black uppercase shadow-sm ${toneClass}`}>{children}</span>;
}

function IconTextBadge({
  children,
  icon,
  tone
}: {
  children: string;
  icon: "missing" | "owned";
  tone: "slate" | "teal";
}) {
  const Icon = icon === "owned" ? CheckCircle2 : Sparkles;
  const toneClass = tone === "teal" ? "bg-binder-teal text-white" : "bg-slate-800 text-white";

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-black uppercase shadow-sm ${toneClass}`}>
      <Icon aria-hidden="true" className="h-3 w-3" />
      {children}
    </span>
  );
}

function IconBadge({
  icon,
  label,
  tone
}: {
  icon: "favorite" | "trade";
  label: string;
  tone: "gold" | "red";
}) {
  const Icon = icon === "favorite" ? Star : Heart;

  return (
    <span
      aria-label={label}
      className={[
        "inline-flex h-6 w-6 items-center justify-center rounded-full shadow-sm",
        tone === "gold" ? "bg-binder-gold text-binder-ink" : "bg-binder-red text-white"
      ].join(" ")}
      title={label}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
    </span>
  );
}

function MetaLine({
  icon,
  label
}: {
  icon: "location" | "number" | "package" | "tag";
  label: string;
}) {
  const Icon = {
    location: MapPin,
    number: Tag,
    package: Package,
    tag: Tag
  }[icon];

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-binder-teal" />
      <span className="truncate">{label}</span>
    </div>
  );
}
