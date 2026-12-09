"use client";
import { IntakeRemovalContext } from "./IntakeRemoval";
import { useState, useCallback } from "react";
import { getVendorTypeConfig } from "@/lib/vendorTypeConfigs";
import ContractPayment from "./ContractPayment";
import IntakeForm from "./IntakeForm";
import Link from "next/link";
import TimelinePlanner from "./TimelinePlanner";
import LogisticsPanel from "./LogisticsPanel";
import FileVault from "./FileVault";
import ChecklistDeadlines from "./ChecklistDeadlines";
import type { GuestSummary } from "@/lib/wedding-guests";
import GuestDataPanel from "./GuestDataPanel";
import MoodboardUploader from "./MoodboardUploader";
import ApprovalButton from "./ApprovalButton";
import PhotoUploadPanel from "./PhotoUploadPanel";
import SetlistPlanner from "./SetlistPlanner";
import MenuBuilder from "./MenuBuilder";
import CouvertCalculator from "./CouvertCalculator";
import ShotlistBuilder from "./ShotlistBuilder";
import GalleryDelivery from "./GalleryDelivery";
import VideoDelivery from "./VideoDelivery";
import BruidsteamBuilder from "./BruidsteamBuilder";
import MaterialChecklist from "./MaterialChecklist";
import VenueRooms from "./VenueRooms";
import VendorAccessTimes from "./VendorAccessTimes";
import DayOfContact from "./DayOfContact";
import RittenPlanner from "./RittenPlanner";
import ChauffeurInfo from "./ChauffeurInfo";
import DeliverablesTracker from "./DeliverablesTracker";
import PortieCalculator from "./PortieCalculator";
import VenueInfo, { type VenueInfoData } from "./VenueInfo";

interface Props {
  weddingId: string;
  wvId: string;
  vendorId?: string;
  vendorType: string;
  vendorName: string;
  initialBooking: {
    status: string;
    depositAmount?: number | null;
    depositDue?: string | null;
    depositPaid: boolean;
    finalAmount?: number | null;
    finalDue?: string | null;
    finalPaid: boolean;
    contractUrl?: string | null;
    intakeData?: Record<string, unknown> | null;
    requiredIntakeKeys?: string[];
  };
  documents: Array<{ id: string; name: string; fileKey: string; mimeType: string; fileSize: number; category: string; createdAt: string; uploadedBy: string }>;
  timelineBlocks: Array<{ id: string; startTime: string; duration: number; title: string; description?: string | null; location?: string | null; phase?: string | null }>;
  tasks: Array<{ id: string; title: string; status: string; dueDate?: string | null }>;
  guests: Array<{ id: string; name: string; dietary?: string | null; allergies?: string | null; rsvpStatus: string; side: string }>;
  totalGuests: number;
  guestSummary?: GuestSummary | null;
  userRole: string;
  userId: string;
  userName?: string;
  vendorUserId?: string | null;
  vendorIsPremium?: boolean;
  vendorDisabledModules?: string[];
  vendorExtraModules?: string[];
  venueInfo?: VenueInfoData | null;
  logisticsDefaults?: Record<string, string | undefined>;
}

export default function DashboardEngine({
  weddingId, wvId, vendorId, vendorType, vendorName, initialBooking,
  documents, timelineBlocks, tasks, guests, totalGuests, guestSummary, userRole, userId, userName, vendorUserId,
  vendorIsPremium, vendorDisabledModules, vendorExtraModules, venueInfo, logisticsDefaults,
}: Props) {
  const config = getVendorTypeConfig(vendorType);
  const [booking, setBooking] = useState(initialBooking);

  const isPlanner = ["admin", "planner", "team_member"].includes(userRole);
  const isVendor = userRole === "vendor" && vendorUserId === userId;
  // Intake/logistics-velden mag ook het bruidspaar zelf invullen — de taken
  // die uit deze velden voortkomen zijn immers voor bruidspaar én planner.
  const canEditIntake = isPlanner || userRole === "couple";
  const intakeData = (booking.intakeData ?? {}) as Record<string, unknown>;
  const requiredIntakeKeys = booking.requiredIntakeKeys ?? [];

  const toggleRequiredKey = useCallback(async (key: string, next: boolean) => {
    const nextKeys = next
      ? Array.from(new Set([...requiredIntakeKeys, key]))
      : requiredIntakeKeys.filter((k) => k !== key);
    const res = await fetch(`/api/weddings/${weddingId}/vendors/${wvId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requiredIntakeKeys: nextKeys }),
    });
    if (res.ok) {
      const { booking: updated } = await res.json();
      setBooking(updated);
    }
  }, [weddingId, wvId, requiredIntakeKeys]);

  // Effectieve moduleset = (categorie-default ∪ door admin toegekende extra's)
  // min de modules die de leverancier zelf uitgezet heeft (alleen premium
  // leveranciers mogen modules uitzetten — anders blijft de default staan).
  const disabled = vendorIsPremium ? (vendorDisabledModules ?? []) : [];
  const available = Array.from(new Set([...(config.modules ?? []), ...(vendorExtraModules ?? [])]));
  const modules = available.filter((m) => !disabled.includes(m));
  const hasIntake = (config.intakeFields?.length ?? 0) > 0;
  const hasLogistics = (config.logisticsFields?.length ?? 0) > 0 && !disabled.includes("logisticsPanel");
  const hasTimeline = !isVendor;


  const patchBooking = useCallback(async (patch: Record<string, unknown>) => {
    const res = await fetch(`/api/weddings/${weddingId}/vendors/${wvId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const { booking: updated } = await res.json();
      setBooking(updated);
    }
  }, [weddingId, wvId]);

  const patchIntake = useCallback(async (newData: Record<string, unknown>, appendPhotos?: "photos" | "moodboardPhotos") => {
    const res = await fetch(`/api/weddings/${weddingId}/vendors/${wvId}/intake`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intakePatch: newData, appendPhotos }),
    });
    if (!res.ok) return false;
    const { booking: updated } = await res.json();
    setBooking(updated);
    return true;
  }, [weddingId, wvId]);

  const removeItem = useCallback(async (field: string, id: string, parentId?: string) => {
    const response = await fetch(`/api/weddings/${weddingId}/vendors/${wvId}/intake`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ removeItem: { field, id, parentId } }),
    });
    if (!response.ok) throw new Error();
    const { booking: updated } = await response.json();
    setBooking(updated);
  }, [weddingId, wvId]);

  return (
    <IntakeRemovalContext.Provider value={removeItem}><div style={{ display: "grid", gap: "var(--space-6)" }}>
      {venueInfo && <VenueInfo venue={venueInfo} />}

      <ContractPayment
        weddingId={weddingId}
        wvId={wvId}
        vendorName={vendorName}
        depositAmount={booking.depositAmount}
        depositDue={booking.depositDue}
        depositPaid={booking.depositPaid}
        finalAmount={booking.finalAmount}
        finalDue={booking.finalDue}
        finalPaid={booking.finalPaid}
        contractUrl={booking.contractUrl}
        onUpdate={patchBooking}
        isPlanner={isPlanner}
        isVendor={isVendor}
        isCouple={userRole === "couple"}
      />


      {modules.includes("setlistPlanner") && (
        <SetlistPlanner intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("menuBuilder") && (
        <MenuBuilder intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("couvertCalculator") && (
        <CouvertCalculator guestSummary={guestSummary} guests={guests} intakeData={intakeData} />
      )}

      {modules.includes("shotlistBuilder") && (
        <ShotlistBuilder intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("galleryDelivery") && (
        <GalleryDelivery intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("videoDelivery") && (
        <VideoDelivery intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("bruidsteamBuilder") && (
        <BruidsteamBuilder intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("materialChecklist") && (
        <MaterialChecklist intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("venueRooms") && (
        <VenueRooms intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} vendorId={vendorId} />
      )}

      {modules.includes("vendorAccessTimes") && (
        <VendorAccessTimes intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("dayOfContact") && (
        <DayOfContact intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("rittenPlanner") && (
        <RittenPlanner intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("chauffeurInfo") && (
        <ChauffeurInfo intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={isPlanner} />
      )}

      {modules.includes("photoUpload") && (
        <PhotoUploadPanel
          intakeData={intakeData}
          onUpdate={patchIntake}
          isVendor={isVendor}
          isPlanner={canEditIntake}
          weddingId={weddingId}
          wvId={wvId}
        />
      )}

      {modules.includes("deliverablesTracker") && (
        <DeliverablesTracker key={wvId} weddingId={weddingId} wvId={wvId} configs={config.deliverables} isPlanner={isPlanner} isVendor={isVendor} isCouple={userRole === "couple"} />
      )}

      <FileVault documents={documents} weddingId={weddingId} wvId={wvId} userId={userId} isPlanner={isPlanner} isVendor={isVendor} isCouple={userRole === "couple"} />

      {hasTimeline && (
        <TimelinePlanner
          blocks={timelineBlocks}
          templates={disabled.includes("timelinePlanner") ? [] : config.timelineTemplate ?? []}
          weddingId={weddingId}
          wvId={wvId}
          isPlanner={canEditIntake}
          isVendor={isVendor}
        />
      )}

      {isVendor && (
        <Link className="ddp-btn-secondary justify-self-start" href={`/weddings/${weddingId}/draaiboek`}>
          Open het draaiboek van deze bruiloft
        </Link>
      )}

      {hasLogistics && (
        <LogisticsPanel
          fields={config.logisticsFields!}
          intakeData={intakeData}
          onUpdate={patchIntake}
          isPlanner={canEditIntake}
          isVendor={isVendor}
          requiredKeys={requiredIntakeKeys}
          onToggleRequired={toggleRequiredKey}
          defaults={logisticsDefaults}
        />
      )}

      {hasIntake && (
        <IntakeForm
          weddingId={weddingId}
          wvId={wvId}
          fields={config.intakeFields!}
          intakeData={intakeData}
          onUpdate={patchIntake}
          isPlanner={canEditIntake}
          isVendor={isVendor}
          requiredKeys={requiredIntakeKeys}
          onToggleRequired={toggleRequiredKey}
        />
      )}

      {modules.includes("moodboardUploader") && (
        <MoodboardUploader wvId={wvId} intakeData={intakeData} onUpdate={patchIntake} isVendor={isVendor} isPlanner={canEditIntake} weddingId={weddingId} editorName={userName} editorIsVendor={isVendor} />
      )}

      {modules.includes("portieCalculator") && (
        <PortieCalculator guestSummary={guestSummary} guests={guests} totalGuests={totalGuests} intakeData={intakeData} />
      )}

      {modules.includes("guestDataPanel") && config.readsGuestData && (
        <GuestDataPanel guestSummary={guestSummary} guests={guests} weddingId={weddingId} totalGuests={totalGuests} isPlanner={isPlanner} />
      )}

      {modules.includes("checklistDeadlines") && (
        <ChecklistDeadlines tasks={tasks} weddingId={weddingId} />
      )}


      {isPlanner && (
        <ApprovalButton status={booking.status} onUpdate={patchBooking} isPlanner={isPlanner} />
      )}
    </div></IntakeRemovalContext.Provider>
  );
}
