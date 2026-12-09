import Swal from "sweetalert2";
import { v4 as uuidv4 } from "uuid";
import {
  ANPRMatchResult,
  ANPRVehicleResponse,
  CarBrand,
  CarPart,
  DropdownOption,
  Ticket,
  Vehicle,
  VehiclePhoto,
} from "../types";
import { formatPhoneNumber } from "../lib/clientUtils";
import { matchCatalogEntry } from "./catalogMatching";
import {
  CatalogField,
  CatalogFieldResolution,
  CatalogResolveRequest,
  CatalogResolveResponse,
} from "../types/vehicleCatalog";

export const generateTicketNumber = ({
  setForm,
}: {
  setForm: React.Dispatch<React.SetStateAction<Partial<Ticket>>>;
}) => {
  // Generate a UUID, remove dashes, and take the first 6 alphanumeric characters
  const alphanumericSix = uuidv4()
    .replace(/-/g, "")
    .substring(0, 6)
    .toUpperCase();

  setForm((prev: Partial<Ticket>) => ({
    ...prev,
    ticketNumber: alphanumericSix,
  }));
};

const buildDamageStatus = (
  incidentParts: CarPart[],
  descriptions: Record<string, string>,
  labelMapsByView: { [view: string]: Record<string, string[]> }
): Record<
  string,
  Record<string, { isDamaged: boolean; description: string }>
> => {
  const damageStatus: Record<
    string,
    Record<string, { isDamaged: boolean; description: string }>
  > = {};

  for (const view in labelMapsByView) {
    const labelMap = labelMapsByView[view];
    const viewDamage: Record<
      string,
      { isDamaged: boolean; description: string }
    > = {};

    for (const label in labelMap) {
      const partIds = labelMap[label];
      const isDamaged = partIds?.some((id) =>
        incidentParts?.includes(id as unknown as CarPart)
      );

      if (isDamaged) {
        const cleanLabel = label.replace(/\s+/g, "").toLowerCase(); // Normalize label
        viewDamage[cleanLabel] = {
          isDamaged: true,
          description: descriptions[label] || "",
        };
      }
    }

    if (Object.keys(viewDamage).length > 0) {
      damageStatus[view] = viewDamage;
    }
  }

  return damageStatus;
};

// Submit Form
export const handleParkVehicle = async (
  e: React.FormEvent,
  form: Partial<Ticket>,
  setForm: React.Dispatch<React.SetStateAction<Partial<Ticket>>>,
  incidentParts: CarPart[],
  descriptions: Record<string, string>,
  noIncident: boolean,
  setLoader: React.Dispatch<React.SetStateAction<boolean>>,
  locationMode: "live" | "manual",
  latitude: number,
  longitude: number,
  propertyId: string | null,
  setReloadPageData: React.Dispatch<React.SetStateAction<boolean>>,
  router: { refresh: () => void },
  setSubmitted: React.Dispatch<React.SetStateAction<boolean>>,
  setInitialForm: React.Dispatch<React.SetStateAction<Partial<Ticket>>>,
  setIncidentParts: React.Dispatch<React.SetStateAction<CarPart[]>>,
  setDescriptions: React.Dispatch<React.SetStateAction<Record<string, string>>>,
  frontViewLabelsMap: Record<string, string[]>,
  rearViewLabelsMap: Record<string, string[]>,
  passengerViewLabelsMap: Record<string, string[]>,
  driverViewLabelsMap: Record<string, string[]>,
  photos: string[] = [],
  setVehiclePhotoUrls?: React.Dispatch<React.SetStateAction<string[]>>,
  keySlotId?: string | null,
  primaryColor?: string
) => {
  e.preventDefault();

  const confirmButtonColor = primaryColor || "#d6a800";

  if (!form?.areaCode) {
    setForm((prev) => ({ ...prev, areaCode: "+1" }));
  }

  if (
    !form?.phoneNumber ||
    !form?.make ||
    !form?.model ||
    !form?.type ||
    !form?.color ||
    !form?.pin
  ) {
    const missingFields: string[] = [];

    if (!form?.areaCode || !form?.phoneNumber)
      missingFields.push("Phone Number");
    if (!form?.make) missingFields.push("Make");
    if (!form?.model) missingFields.push("Model");
    if (!form?.type) missingFields.push("Type");
    if (!form?.color) missingFields.push("Color");
    if (!form?.pin) missingFields.push("PIN");

    Swal.fire({
      confirmButtonColor,
      icon: "warning",
      title: "Incomplete Form",
      text: `Please fill all required fields: ${missingFields.join(", ")}`,
    });

    return;
  }

  const hasIncidentData =
    Number(incidentParts?.length) > 0 || photos.length > 0;

  if (!hasIncidentData && !noIncident) {
    Swal.fire({
      confirmButtonColor,
      icon: "warning",
      title: "Incident Report Required",
      text: "Please complete the vehicle incident report by marking damaged parts, taking photos, or checking 'No Incident'.",
    });
    return;
  }

  const rawPhone = (form?.phoneNumber || "").replace(/\D/g, "");
  if (rawPhone?.length < 10) {
    Swal.fire({
      confirmButtonColor,
      icon: "warning",
      title: "Invalid Phone Number",
      text: "Please enter a valid phone number with at least 10 digits.",
    });
    return;
  }

  // Check for missing descriptions before submission
  const allLabelsMap = {
    ...frontViewLabelsMap,
    ...rearViewLabelsMap,
    ...passengerViewLabelsMap,
    ...driverViewLabelsMap,
  };

  // Create a reverse map: partId -> label
  const partIdToLabelMap = Object.entries(allLabelsMap).reduce(
    (acc, [label, ids]) => {
      ids.forEach((id) => {
        acc[id] = label;
      });
      return acc;
    },
    {} as Record<string, string>
  );

  const missingDescriptions = incidentParts?.filter((partId) => {
    const label = partIdToLabelMap[partId as unknown as string];
    return label && (!descriptions[label] || descriptions[label].trim() === "");
  });

  if (Number(missingDescriptions?.length) > 0 && !noIncident) {
    Swal.fire({
      confirmButtonColor,
      icon: "warning",
      title: "Missing Descriptions",
      text: "Please provide a description for all marked damages before submitting.",
    });
    return;
  }

  setLoader(true);

  // const rawPhone = (form?.phoneNumber || "").replace(/\D/g, ""); // Remove non-digit characters

  let damageStatus = buildDamageStatus(incidentParts, descriptions, {
    frontview: frontViewLabelsMap,
    rearview: rearViewLabelsMap,
    passengerview: passengerViewLabelsMap,
    driverview: driverViewLabelsMap,
  });

  if (Object.keys(damageStatus)?.length === 0) {
    damageStatus = {};
  }

  const submitTicket = async (resolvedLat: number, resolvedLng: number) => {
    const rawPhone = (form?.phoneNumber || "").replace(/\D/g, "");
    const last10 = rawPhone.slice(-10); // always keep only 10 digits
    const validAreaCode = form?.areaCode || "+1";

    const sendForm = {
      latitude: resolvedLat,
      longitude: resolvedLng,
      propertyId: propertyId,
      firstName: form?.firstName,
      lastName: form?.lastName,
      phone: validAreaCode + last10, // correct composition
      pin: form?.pin,
      makeId: parseInt(form?.make || "0"),
      modelId: parseInt(form?.model || "0"),
      typeId: parseInt(form?.type || "0"),
      colorId: parseInt(form?.color || "0"),
      licensePlate: form?.licensePlate || "",
      ticketNumber: form?.ticketNumber || uuidv4().slice(0, 6),
      destination: form?.placeToVisit as string,
      damageStatus,
      keySlotId: keySlotId || undefined,
      photos: photos.length > 0 ? photos.map((url) => ({ url })) : undefined,
      // Optional — omitted from the payload when not set, so the default flow is unchanged
      organizerUserId: form?.organizerUserId || undefined,
      parkingFloorId: form?.parkingFloorId ?? undefined,
    };

    console.log("[CreateTicket] Request payload:", JSON.stringify(sendForm, null, 2));

    try {
      const res = await fetch("/api/vehicleCheckIn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sendForm }),
      });

      const result = await res.json();
      console.log("[CreateTicket] Response:", JSON.stringify(result, null, 2));

      if (result?.status === "200") {
        Swal.fire({
          confirmButtonColor,
          title: "Form Sent",
          icon: "success",
          text: "Vehicle checked in successfully!",
          confirmButtonText: "Continue",
        }).then(async (response) => {
          if (response.isConfirmed) {
            setSubmitted(true);
            setForm({});
            setIncidentParts([]);
            setDescriptions({});
            setInitialForm({});
            setVehiclePhotoUrls?.([]);
            setReloadPageData(true);
          }
        });
      } else {
        console.log("Error: Unexpected response:", result);
        Swal.fire({
          confirmButtonColor,
          icon: "error",
          title: "Submission Failed",
          text: result?.message || "Something went wrong. Please try again.",
        });
      }
    } catch (error) {
      console.error("Error submitting form:", error);
      Swal.fire({
        confirmButtonColor,
        icon: "error",
        title: "Submission Failed",
        text: "Something went wrong. Please try again.",
      });
    } finally {
      setLoader(false);
    }
  };

  if (locationMode === "manual") {
    await submitTicket(latitude, longitude);
  } else {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        await submitTicket(position.coords.latitude, position.coords.longitude);
      },
      (error: GeolocationPositionError) => {
        console.error("Geolocation error:", error);
        Swal.fire({
          confirmButtonColor,
          icon: "error",
          title: "Location Error",
          text: "Unable to retrieve your location. Please allow location access and try again.",
        });
        setLoader(false);
      }
    );
  }
};


// Resolve a value to a numeric ID string.
// The API may return either a numeric ID or a name string.
const resolveToId = (
  value: unknown,
  list?: { id: number; name: string }[]
): string => {
  if (value == null || value === "") return "";
  const str = String(value);
  // Already a numeric ID — return as-is
  if (/^\d+$/.test(str)) return str;
  // Reverse-lookup: find the ID by matching the name
  if (list) {
    const match = list.find(
      (item) => item.name.toLowerCase() === str.toLowerCase()
    );
    if (match) return String(match.id);
  }
  return "";
};

export const fetchUserDataByPhone = async (
  areaCode: string,
  phone: string,
  setForm: React.Dispatch<React.SetStateAction<Partial<Ticket>>>,
  setExistingVehicles: React.Dispatch<React.SetStateAction<Vehicle[]>>,
  carBrands?: CarBrand[],
  vehicleTypes?: DropdownOption[],
  vehicleColors?: DropdownOption[],
  setModels?: React.Dispatch<React.SetStateAction<DropdownOption[]>>,
  setIsPhoneLookupLoading?: React.Dispatch<React.SetStateAction<boolean>>,
  setSelectedVehiclePhotos?: React.Dispatch<React.SetStateAction<VehiclePhoto[]>>
): Promise<void> => {
  try {
    setIsPhoneLookupLoading?.(true);

    // Compose full international number: e.g. "+1" + "7874849124" → "+17874849124"
    const digits = phone.replace(/\D/g, "");
    const code = (areaCode || "+1").trim();
    const fullPhone = code + digits;

    const res = await fetch(`/api/getVehicle/byPhone`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phoneNumber: fullPhone }),
    });

    const data = await res.json();
    const preFill = data?.result?.data;

    if (!preFill) return;

    // Flatten carBrands to a simple list for make lookup
    const brandsFlat = carBrands?.map((b) => ({ id: b.id, name: b.name }));

    // Normalize vehicles: API may return name strings ("Hyundai", "SUV", "Gray")
    // but our dropdowns use numeric IDs. Resolve names → IDs.
    const rawVehicles = preFill?.vehicles || [];
    const vehicles: Vehicle[] = rawVehicles.map(
      (v: Record<string, unknown>) => {
        // Resolve make: prefer makeId, fall back to make (could be name or ID)
        let makeId = resolveToId(v.makeId ?? v.make, brandsFlat);

        // Resolve model: needs brand context to find the correct model list
        const brand = carBrands?.find((b) => b.id === parseInt(makeId || "0"));
        let modelId = resolveToId(v.modelId ?? v.model, brand?.models);

        // Fallback: if model not found under the resolved brand, search all brands
        if (!modelId && (v.modelId || v.model)) {
          for (const b of carBrands || []) {
            const fallback = resolveToId(v.modelId ?? v.model, b.models);
            if (fallback) {
              modelId = fallback;
              makeId = String(b.id);
              break;
            }
          }
        }

        return {
          id: String(v.id || ""),
          make: makeId,
          model: modelId,
          type: resolveToId(v.typeId ?? v.type, vehicleTypes),
          color: resolveToId(v.colorId ?? v.color, vehicleColors),
          licensePlate: String(v.licensePlate || ""),
          damagedParts: v.damagedParts as CarPart[] | undefined,
          photos: Array.isArray(v.photos) ? v.photos as { id: number; url: string; createdDateTime: string }[] : undefined,
        };
      }
    );
    setExistingVehicles(vehicles);

    // Use functional updater to avoid spreading stale form state
    setForm((prev) => {
      const updated: Partial<Ticket> = {
        ...prev,
        patronId: preFill?.patronId,
        areaCode: prev?.areaCode || "+1",
        phoneNumber: formatPhoneNumber(phone),
        firstName: preFill?.firstName,
        lastName: preFill?.lastName,
        placeToVisit: preFill?.placeToVisit,
      };

      // Auto-fill vehicle fields when exactly one vehicle is saved
      if (vehicles.length === 1) {
        const vehicle = vehicles[0];
        updated.make = vehicle.make;
        updated.model = vehicle.model;
        updated.type = vehicle.type;
        updated.color = vehicle.color;
        updated.licensePlate = vehicle.licensePlate || "";
        updated.damagedParts = vehicle.damagedParts;
      }

      return updated;
    });

    // Populate model dropdown and photos when one vehicle is auto-selected
    if (vehicles.length === 1) {
      if (carBrands && setModels) {
        const brand = carBrands.find(
          (b) => b.id === parseInt(vehicles[0].make || "0")
        );
        if (brand) setModels(brand.models);
      }
      setSelectedVehiclePhotos?.(vehicles[0].photos || []);
    }
  } catch (err) {
    console.error("Failed to fetch user data:", err);
  } finally {
    setIsPhoneLookupLoading?.(false);
  }
};

// ANPR Vehicle Recognition — match API response to existing dropdown options
// (same comparison rules as the server-side catalog resolver)
export const matchANPRToDropdowns = (
  anprData: ANPRVehicleResponse,
  carBrands: CarBrand[],
  vehicleTypes: DropdownOption[],
  vehicleColors: DropdownOption[]
): ANPRMatchResult => {
  const body = anprData?.body;
  const bodyType = body?.label || "";
  const colorName = body?.color?.name || "";
  const brandName = body?.make_model?.brand || "";
  const modelName = body?.make_model?.model || "";

  const matchedType = matchCatalogEntry(bodyType, vehicleTypes);
  const matchedColor = matchCatalogEntry(colorName, vehicleColors);
  const matchedBrand = matchCatalogEntry(brandName, carBrands);
  const matchedModel = matchedBrand
    ? matchCatalogEntry(modelName, matchedBrand.models)
    : null;

  return {
    makeId: matchedBrand?.id?.toString() || "",
    modelId: matchedModel?.id?.toString() || "",
    typeId: matchedType?.id?.toString() || "",
    colorId: matchedColor?.id?.toString() || "",
    confidence: {
      brand: body?.make_model?.brand_confidence ?? null,
      model: body?.make_model?.model_confidence ?? null,
      type: body?.confidence ?? null,
    },
    raw: {
      brand: brandName,
      model: modelName,
      type: bodyType,
      color: colorName,
    },
    brandUncertain: body?.make_model?.brand_uncertain === true,
  };
};

// ANPR → catalog: fields detected by recognition that have no catalog id yet
export const getUnresolvedANPRFields = (
  match: ANPRMatchResult
): CatalogField[] => {
  const pairs: [CatalogField, string, string][] = [
    ["brand", match.raw.brand, match.makeId],
    ["model", match.raw.model, match.modelId],
    ["type", match.raw.type, match.typeId],
    ["color", match.raw.color, match.colorId],
  ];
  return pairs
    .filter(([, detected, id]) => !!detected?.trim() && !id)
    .map(([field]) => field);
};

// Asks the server to find or auto-create the detected values in the catalog
export const resolveANPRCatalog = async (
  match: ANPRMatchResult,
  confirmedFields: CatalogField[] = []
): Promise<CatalogResolveResponse | null> => {
  const body: CatalogResolveRequest = {
    detected: {
      brand: match.raw.brand,
      model: match.raw.model,
      type: match.raw.type,
      color: match.raw.color,
    },
    confidence: match.confidence,
    brandUncertain: match.brandUncertain,
    confirmedFields,
  };

  try {
    const res = await fetch("/api/vehicleRecognition/resolve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data: CatalogResolveResponse = await res.json();
    return data?.status === "200" ? data : null;
  } catch (error) {
    console.error("Vehicle catalog resolve failed:", error);
    return null;
  }
};

// Fills the match ids with the ones resolved (or created) by the server
export const applyCatalogResolutions = (
  match: ANPRMatchResult,
  resolutions: Record<CatalogField, CatalogFieldResolution>
): ANPRMatchResult => {
  const idOf = (field: CatalogField, current: string) =>
    resolutions[field]?.id != null ? String(resolutions[field].id) : current;

  return {
    ...match,
    makeId: idOf("brand", match.makeId),
    modelId: idOf("model", match.modelId),
    typeId: idOf("type", match.typeId),
    colorId: idOf("color", match.colorId),
  };
};
