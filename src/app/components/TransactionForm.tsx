"use client";

import React, { useEffect, useState } from "react";
import Swal from "sweetalert2";

import { FaCreditCard } from "react-icons/fa";
import {
  MdCallSplit,
  MdCardGiftcard,
  MdExpandMore,
  MdOutlineReceiptLong,
  MdPassword,
  MdPayment,
} from "react-icons/md";
import { RiSecurePaymentFill } from "react-icons/ri";
import {
  findLatestRateChange,
  formatDate,
  formatHour,
  parseLocationName,
  parseLocationValue,
} from "../lib/clientUtils";

import { PaymentTerminal, RateChangeAudit } from "../types";
import { useProperty } from "../context/PropertyContext";
import { isAdminRole } from "../helpers/roleHelpers";

import FormInput from "./elements/FormInput";

interface TransactionForm {
  amount: number;
  paymentMethod: string;
  transactionTypeId: number;
  notes?: string;
  pin?: string;
  value?: number;
}

interface TransactionFormProps {
  form: TransactionForm;
  setForm: React.Dispatch<React.SetStateAction<TransactionForm>>;
  ticketId?: string;
  missingFields?: string[];
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setReloadPageData: React.Dispatch<React.SetStateAction<boolean>>;
  latitude?: number;
  longitude?: number;
  locationMode?: "live" | "manual";
  propertyId?: string | null;
  placeToVisit?: string;
  ticketPrice?: number | null;
  ticketTransactionTypeId?: number | null;
}

interface TransactionType {
  id: string;
  name: string;
  value: number;
  taxable?: boolean;
  stateTaxRate?: number;
  cityTaxRate?: number;
}

const PAYMENT_METHODS = [
  {
    key: "ecr",
    label: "Card (POS)",
    icon: <FaCreditCard className="h-4 w-4" />,
  },
  { key: "athm", label: "ATH Movil", icon: <MdPayment className="h-4 w-4" /> },
  // {
  //   key: "p2p",
  //   label: "Online Payment",
  //   icon: <MdPayment className="h-4 w-4" />,
  // },
  // { key: "cash", label: "Cash", icon: <MdPayment className="h-4 w-4" /> },
];
// const RECEIPT_OPTIONS = [
//   { key: "both", label: "POS + Digital" },
//   { key: "pos", label: "POS Only" },
//   { key: "html", label: "Digital Only" },
//   { key: "no", label: "No Receipt" },
// ];

function roundToTwo(n: number): number {
  return Math.round(n * 100) / 100;
}

function calcDisplayTotal(base: number, taxable?: boolean): number {
  if (!taxable) return base;
  const stateTax = roundToTwo(base * 0.105);
  const cityTax = roundToTwo(base * 0.01);
  return roundToTwo(base + stateTax + cityTax);
}

/**
 * Reverse tax calculation: given a desired total (tax included),
 * returns the base amount that, when the backend auto-adds PR taxes
 * (10.5% state + 1% municipal), produces exactly the desired total.
 */
function calcBaseFromTotal(desiredTotal: number, taxable?: boolean): number {
  if (!taxable) return desiredTotal;
  const combinedRate = 1 + 0.105 + 0.01; // 1.115
  const base = roundToTwo(desiredTotal / combinedRate);
  // Verify forward calculation matches; adjust +1¢ if rounding fell short
  if (calcDisplayTotal(base, true) < desiredTotal) {
    const baseUp = roundToTwo(base + 0.01);
    if (calcDisplayTotal(baseUp, true) <= desiredTotal) return baseUp;
  }
  return base;
}

const getPrimaryThemeColor = () => {
  if (typeof window === "undefined") return "#d6a800";

  return (
    getComputedStyle(document.documentElement)
      .getPropertyValue("--primary")
      .trim() || "#d6a800"
  );
};

export default function TransactionForm({
  form,
  setForm,
  ticketId,
  missingFields = [],
  setOpen,
  latitude,
  longitude,
  locationMode,
  propertyId,
  setReloadPageData,
  placeToVisit,
  ticketPrice,
  ticketTransactionTypeId,
}: TransactionFormProps) {
  const {
    accountUser,
    userRole,
    latitude: ctxLatitude,
    longitude: ctxLongitude,
  } = useProperty();

  const isAdmin = isAdminRole(userRole);

  const [loader, setLoader] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [courtesyLoading, setCourtesyLoading] = useState(false);
  const [transactionTypes, setTransactionTypes] = useState<TransactionType[]>(
    [],
  );
  const [terminals, setTerminals] = useState<PaymentTerminal[]>([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("ecr");
  const [selectedTerminalId, setSelectedTerminalId] = useState("");
  const [receiptOutput, setReceiptOutput] = useState("both");
  const [receiptEmail, setReceiptEmail] = useState("no");
  const [tip, setTip] = useState(0);

  // Split Payment state
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitFirstAmount, setSplitFirstAmount] = useState("");
  const [splitPhase, setSplitPhase] = useState<"first" | "second" | "done">("first");
  const [splitFirstPaid, setSplitFirstPaid] = useState(0);

  // Room Charge detection
  const isRoomChargeCheckout =
    placeToVisit != null &&
    parseLocationName(placeToVisit).toLowerCase().startsWith("room charge");
  const [roomChargeLoading, setRoomChargeLoading] = useState(false);

  // Courtesy detection — rate was set to $0.00 without a standard rate type
  // (e.g. via the QR "Update Rate" page) before reaching checkout
  const isCourtesyCheckout =
    !isRoomChargeCheckout && ticketPrice === 0 && !ticketTransactionTypeId;
  const isNoChargeCheckout = isRoomChargeCheckout || isCourtesyCheckout;
  const [courtesyAudit, setCourtesyAudit] = useState<RateChangeAudit | null>(
    null,
  );

  // Custom rate state — Room Charge also enters custom rate mode (pre-filled with $0)
  const isOtherCheckout =
    placeToVisit != null &&
    parseLocationValue(placeToVisit) === null;
  const [useCustomRate, setUseCustomRate] = useState(isOtherCheckout || isRoomChargeCheckout);
  const [otherName, setOtherName] = useState(() =>
    parseLocationName(placeToVisit) || ""
  );
  const [otherPrice, setOtherPrice] = useState("0.00");
  const [otherTaxable, setOtherTaxable] = useState(false);
  const [showExistingRates, setShowExistingRates] = useState(!isOtherCheckout && !isRoomChargeCheckout);

  // True when the user is using the custom rate card (either from "Other" or manually switched)
  const effectiveOther = useCustomRate;

  useEffect(() => {
    fetchTransactionTypes();
    fetchTerminals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isCourtesyCheckout && ticketId) fetchCourtesyAudit(ticketId);
  }, [isCourtesyCheckout, ticketId]);

  const fetchCourtesyAudit = async (id: string) => {
    try {
      const res = await fetch("/api/getTicketDetails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      const data = await res.json();

      if (data?.status === "200") {
        setCourtesyAudit(findLatestRateChange(data?.data?.ticketLogs));
      }
    } catch (error) {
      console.error("Error fetching courtesy audit:", error);
    }
  };

  // Matches a rate by parsed location name, with fallback for "Room Charge #305" → "Room Charge"
  const findRateByLocationName = (name: string) => {
    const direct = transactionTypes.find((t) => t.name === name);
    if (direct) return direct;
    if (name.includes(" #")) {
      const baseName = name.split(" #")[0];
      return transactionTypes.find((t) => t.name === baseName) || null;
    }
    return null;
  };

  // Auto-select rate based on ticket data or placeToVisit when transaction types are loaded
  useEffect(() => {
    if (transactionTypes.length === 0 || form.paymentMethod) return;

    // Room Charge: set up custom rate mode with pre-filled values
    if (isRoomChargeCheckout) {
      setUseCustomRate(true);
      setOtherName(parseLocationName(placeToVisit) || "Room Charge");
      setOtherPrice("0.00");
      setShowExistingRates(false);
      return;
    }

    // Priority 1: Ticket has an explicitly set price (from creation or admin update)
    if (ticketPrice != null) {
      // Try to find the matching rate type — by ID first, fallback to placeToVisit name
      const matchById =
        ticketTransactionTypeId != null && ticketTransactionTypeId !== 0
          ? transactionTypes.find((t) => Number(t.id) === ticketTransactionTypeId)
          : null;
      const matchByName =
        !matchById && placeToVisit
          ? findRateByLocationName(parseLocationName(placeToVisit))
          : null;
      const match = matchById || matchByName;

      if (match && Math.abs(match.value - ticketPrice) <= 0.01) {
        // Price matches standard rate — select normally
        setForm((prev) => ({
          ...prev,
          paymentMethod: match.name,
          transactionTypeId: Number(match.id),
          value: ticketPrice,
        }));
      } else {
        // Price differs from standard or no match — custom rate mode
        setUseCustomRate(true);
        setOtherName(match?.name || parseLocationName(placeToVisit) || "");
        setOtherPrice(ticketPrice.toFixed(2));
        if (match?.taxable != null) setOtherTaxable(!!match.taxable);
        setShowExistingRates(false);
      }
      return;
    }

    // Priority 2: Fallback to placeToVisit parsing (no ticketPrice set)
    if (!placeToVisit) return;
    const locationName = parseLocationName(placeToVisit);
    const match = findRateByLocationName(locationName);
    if (match) {
      setForm((prev) => ({
        ...prev,
        paymentMethod: match.name,
        transactionTypeId: Number(match.id),
        value: match.value,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactionTypes, placeToVisit, ticketTransactionTypeId, ticketPrice]);

  const fetchTransactionTypes = async () => {
    try {
      const res = await fetch("/api/valetTransaction/types/get", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: propertyId }),
      });

      const data = await res.json();

      if (data?.result?.status === "200") {
        setTransactionTypes(data?.result?.data || []);
      }
    } catch (error) {
      console.error("Error fetching transaction types:", error);
    }
  };

  const fetchTerminals = async () => {
    try {
      const res = await fetch("/api/terminals/get", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: propertyId }),
      });

      const data = await res.json();

      if (data?.result?.status === "200" || data?.result?.status === 200) {
        const terminalList: PaymentTerminal[] = data?.result?.data || [];
        setTerminals(terminalList);

        const defaultTerminal = terminalList.find((t) => t.is_default);
        if (defaultTerminal) {
          setSelectedTerminalId(defaultTerminal.id);
        } else if (terminalList.length === 1) {
          setSelectedTerminalId(terminalList[0].id);
        }
      }
    } catch (error) {
      console.error("Error fetching terminals:", error);
    }
  };

  const selectedTransactionType = effectiveOther
    ? undefined
    : transactionTypes?.find((t) => t?.name === form?.paymentMethod);

  const otherPriceNum = Number(otherPrice) || 0;
  const price = effectiveOther
    ? (otherTaxable ? calcBaseFromTotal(otherPriceNum, true) : otherPriceNum)
    : selectedTransactionType?.value;
  const basePrice = Number(price) || 0;
  const totalAmount = basePrice;
  const displayTotal = effectiveOther
    ? otherPriceNum
    : calcDisplayTotal(basePrice, selectedTransactionType?.taxable);

  // A selected rate whose total is $0.00 (e.g. a property-defined free/validated rate,
  // or a custom $0 rate) has nothing to charge — close the ticket without a terminal.
  const isZeroRateCheckout =
    !isNoChargeCheckout &&
    (effectiveOther || !!selectedTransactionType) &&
    displayTotal === 0;

  const splitSecondAmount = splitEnabled
    ? roundToTwo(displayTotal - splitFirstPaid)
    : 0;

  const resetForm = () => {
    setForm({
      amount: 0,
      paymentMethod: "",
      transactionTypeId: 0,
      notes: "",
      pin: "",
      value: 0,
    });
    setSelectedPaymentMethod("");
    setTip(0);
    setReceiptOutput("both");
    setReceiptEmail("no");
    setSplitEnabled(false);
    setSplitFirstAmount("");
    setSplitPhase("first");
    setSplitFirstPaid(0);
  };

  const resolveLocation = async (): Promise<{
    latitude: number;
    longitude: number;
  }> => {
    if (locationMode === "manual") {
      return {
        latitude: latitude ?? 0,
        longitude: longitude ?? 0,
      };
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        () => {
          resolve({
            latitude: ctxLatitude ?? 0,
            longitude: ctxLongitude ?? 0,
          });
        },
      );
    });
  };

  const executePayment = async (
    payload: Record<string, unknown>,
  ): Promise<Record<string, unknown>> => {
    console.log("[Checkout] Payment body:", JSON.stringify(payload, null, 2));

    Swal.fire({
      title: "Processing Payment",
      html: `<p>Sending payment request...</p><p class="text-sm mt-2 font-semibold"</p>`,
      allowOutsideClick: false,
      showConfirmButton: false,
      didOpen: () => Swal.showLoading(),
    });

    const res = await fetch("/api/valetTransaction/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await res.json();
    console.log("[Checkout] Payment response:", JSON.stringify(result, null, 2));
    Swal.close();
    return result;
  };

  /**
   * Extracts the Evertec response_message from all possible locations
   * in the middleware response. The middleware may nest it differently
   * depending on the operation (sale, void, refund, etc.).
   */
  const extractResponseMessage = (r: Record<string, unknown> | undefined): string => {
    const data = r?.data as Record<string, unknown> | undefined;
    const nested = r?.result as Record<string, unknown> | undefined;
    return (
      (data?.response_message as string) ||
      (r?.response_message as string) ||
      (nested?.response_message as string) ||
      (data?.final_status as string) ||
      (r?.final_status as string) ||
      ""
    ).replace(/"/g, "").trim();
  };

  const extractApprovalCode = (r: Record<string, unknown> | undefined): string => {
    const data = r?.data as Record<string, unknown> | undefined;
    const nested = r?.result as Record<string, unknown> | undefined;
    return (
      (data?.approval_code as string) ||
      (r?.approval_code as string) ||
      (nested?.approval_code as string) ||
      ""
    );
  };

  const extractMessage = (r: Record<string, unknown> | undefined): string => {
    const data = r?.data as Record<string, unknown> | undefined;
    const nested = r?.result as Record<string, unknown> | undefined;
    return (
      (r?.message as string) ||
      (data?.message as string) ||
      (nested?.message as string) ||
      (data?.error as string) ||
      ""
    );
  };

  const handlePaymentResult = (result: Record<string, unknown>) => {
    const r = result?.result as Record<string, unknown> | undefined;

    const responseMessage = extractResponseMessage(r);
    const approvalCode = extractApprovalCode(r);
    const message = extractMessage(r);

    const status =
      r?.status ||
      (r?.data as Record<string, unknown> | undefined)?.status ||
      (r?.result as Record<string, unknown> | undefined)?.status;

    if (status == "200" || status === 200) {
      setOpen(false);
      setReloadPageData(true);

      Swal.fire({
        icon: "success",
        title: "Payment Successful",
        html: `
          <p class="text-sm text-gray-600">${message || "Transaction completed successfully!"}</p>
          ${responseMessage ? `<p class="mt-2 text-xs font-semibold text-emerald-600">${responseMessage}</p>` : ""}
        `,
        showConfirmButton: false,
        timer: 2500,
      });

      resetForm();
    } else {
      const errorText = message || responseMessage || "The payment was not approved. Please try again.";
      const showResponseSeparately = responseMessage && responseMessage !== message;

      Swal.fire({
        icon: "error",
        title: "Payment Failed",
        html: `
          <p class="text-sm text-gray-600">${errorText}</p>
          ${showResponseSeparately ? `<p class="mt-2 text-xs font-bold text-red-500">${responseMessage}</p>` : ""}
          ${approvalCode && approvalCode !== "00" ? `<p class="mt-1 text-[10px] text-slate-400">Code: ${approvalCode}</p>` : ""}
        `,
        confirmButtonColor: getPrimaryThemeColor(),
      });
    }
  };

  const isDuplicateTransaction = (result: Record<string, unknown>): boolean => {
    const r = result?.result as Record<string, unknown> | undefined;
    const message = extractMessage(r).toUpperCase();
    const responseMsg = extractResponseMessage(r).toUpperCase();
    return message.includes("DUPLICAT") || responseMsg.includes("DUPLICAT");
  };

  const buildPayload = (
    location: { latitude: number; longitude: number },
    overrideAmount?: number,
  ): Record<string, unknown> => {
    const isEcr = selectedPaymentMethod === "ecr";
    const isAthm = selectedPaymentMethod === "athm";
    const effectiveTip = isEcr ? 0 : tip;
    const needsTerminal = isEcr || isAthm;

    return {
      ticketId,
      propertyId,
      pin: form.pin,
      latitude: location.latitude,
      longitude: location.longitude,
      paymentMethod: selectedPaymentMethod,
      transactionTypeId: effectiveOther ? 0 : Number(selectedTransactionType!.id),
      amount: overrideAmount ?? totalAmount + effectiveTip,
      terminalId: needsTerminal ? selectedTerminalId : undefined,
      ...(isEcr ? {} : { tip: isAthm ? "0.00" : tip }),
      receiptOutput,
      receiptEmail,
      notes: effectiveOther
        ? `Other: ${otherName || parseLocationName(placeToVisit) || "Other"}${form.notes ? ` | ${form.notes}` : ""}`
        : form.notes || "",
    };
  };

  const processPayment = async (
    payload: Record<string, unknown>,
  ): Promise<Record<string, unknown> | null> => {
    const result = await executePayment(payload);

    if (isDuplicateTransaction(result)) {
      const { isConfirmed } = await Swal.fire({
        icon: "warning",
        title: "Duplicated Transaction",
        html: `
          <p class="text-sm text-gray-600">The terminal detected a duplicated transaction.</p>
          <p class="text-sm text-gray-600 mt-2">Do you want to <strong>force</strong> the transaction through? The tip selected on the terminal will be preserved.</p>
        `,
        showCancelButton: true,
        confirmButtonText: "Yes, Force Transaction",
        cancelButtonText: "No, Decline",
        confirmButtonColor: getPrimaryThemeColor(),
        cancelButtonColor: "#64748b",
        reverseButtons: true,
      });

      if (isConfirmed) {
        return await executePayment({ ...payload, forceDuplicate: "yes" });
      }

      Swal.fire({
        icon: "info",
        title: "Force Duplicate Declined",
        text: "The transaction was not forced. You can try another payment method.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return null;
    }

    return result;
  };

  const isPaymentSuccessful = (result: Record<string, unknown>): boolean => {
    const r = result?.result as Record<string, unknown> | undefined;
    const status =
      r?.status ||
      (r?.data as Record<string, unknown> | undefined)?.status ||
      (r?.result as Record<string, unknown> | undefined)?.status;
    return status == "200" || status === 200;
  };

  const handleSubmit = async () => {
    if (effectiveOther) {
      const parsed = Number(otherPrice);
      if (otherPrice === "" || isNaN(parsed) || parsed < 0) {
        Swal.fire({
          icon: "warning",
          title: "Missing Price",
          text: "Please enter a valid price for this custom rate.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
        return;
      }
      if (parsed === 0 && !isNoChargeCheckout && (!form.notes || !form.notes.trim())) {
        Swal.fire({
          icon: "warning",
          title: "Notes Required",
          text: "Internal notes are required when the rate is $0.00. Please document the reason.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
        return;
      }
    } else if (!selectedTransactionType) {
      Swal.fire({
        icon: "warning",
        title: "Missing Information",
        text: "Please select a transaction type first.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    if (!isNoChargeCheckout && !isZeroRateCheckout && !selectedPaymentMethod) {
      Swal.fire({
        icon: "warning",
        title: "Missing Information",
        text: "Please select a payment method.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    if (!form?.pin || form.pin.length !== 4) {
      Swal.fire({
        icon: "warning",
        title: "PIN Required",
        text: "Please enter your 4-digit PIN before continuing.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    if (!ticketId) {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Ticket ID is missing. Please try again.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    // Room Charge: route through courtesy endpoint (no payment needed)
    if (isRoomChargeCheckout) {
      await handleRoomCharge();
      return;
    }

    // Pre-authorized courtesy: close through courtesy endpoint (no payment needed)
    if (isCourtesyCheckout) {
      await handleAuthorizedCourtesy();
      return;
    }

    // $0.00 rate: nothing to charge — skip terminal, tip and split payment
    if (isZeroRateCheckout) {
      await handleZeroRateCheckout();
      return;
    }

    const needsTerminal =
      selectedPaymentMethod === "ecr" || selectedPaymentMethod === "athm";

    if (needsTerminal && !selectedTerminalId) {
      Swal.fire({
        icon: "warning",
        title: "Terminal Required",
        text: "Please select a terminal for card/ATH Movil payments.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    // Split payment validations
    if (splitEnabled && splitPhase === "first") {
      const firstAmount = parseFloat(splitFirstAmount);
      if (!firstAmount || firstAmount <= 0) {
        Swal.fire({
          icon: "warning",
          title: "Invalid Amount",
          text: "Please enter a valid amount for the first payment.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
        return;
      }
      if (firstAmount >= displayTotal) {
        Swal.fire({
          icon: "warning",
          title: "Invalid Amount",
          text: "The first payment must be less than the total. Disable split payment to pay the full amount.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
        return;
      }
    }

    setLoader(true);

    try {
      const location = await resolveLocation();

      if (splitEnabled && splitPhase === "first") {
        // ── SPLIT: First payment ──
        const firstAmount = parseFloat(splitFirstAmount);
        // Reverse-calc base so backend tax auto-add yields the exact desired total
        const firstBase = calcBaseFromTotal(firstAmount, selectedTransactionType?.taxable);
        const payload = buildPayload(location, firstBase);

        const result = await processPayment(payload);
        if (!result) { setLoader(false); return; }

        if (isPaymentSuccessful(result)) {
          setSplitFirstPaid(firstAmount);
          setSplitPhase("second");

          Swal.fire({
            icon: "success",
            title: "First Payment Successful",
            html: `
              <p class="text-sm text-gray-600">$${firstAmount.toFixed(2)} processed successfully.</p>
              <p class="text-sm text-gray-600 mt-2">Remaining: <strong>$${roundToTwo(displayTotal - firstAmount).toFixed(2)}</strong></p>
              <p class="text-sm text-gray-600 mt-1">Please proceed with the second payment.</p>
            `,
            confirmButtonColor: getPrimaryThemeColor(),
          });
        } else {
          handlePaymentResult(result);
        }
      } else if (splitEnabled && splitPhase === "second") {
        // ── SPLIT: Second payment ──
        const remaining = roundToTwo(displayTotal - splitFirstPaid);
        // Reverse-calc base so backend tax auto-add yields the exact remaining total
        const remainingBase = calcBaseFromTotal(remaining, selectedTransactionType?.taxable);
        const payload = buildPayload(location, remainingBase);

        const result = await processPayment(payload);
        if (!result) { setLoader(false); return; }

        if (isPaymentSuccessful(result)) {
          setOpen(false);
          setReloadPageData(true);

          Swal.fire({
            icon: "success",
            title: "Payment Complete",
            html: `
              <p class="text-sm text-gray-600">Both payments processed successfully!</p>
              <p class="text-xs text-gray-500 mt-2">1st: $${splitFirstPaid.toFixed(2)} — 2nd: $${remaining.toFixed(2)}</p>
            `,
            showConfirmButton: false,
            timer: 2500,
          });

          resetForm();
        } else {
          handlePaymentResult(result);
        }
      } else {
        // ── Normal (non-split) payment ──
        const isEcr = selectedPaymentMethod === "ecr";
        const effectiveTip = isEcr ? 0 : tip;
        const payload = buildPayload(location, totalAmount + effectiveTip);

        const result = await processPayment(payload);
        if (!result) { setLoader(false); return; }

        handlePaymentResult(result);
      }
    } catch (error) {
      console.error("Error submitting transaction:", error);
      Swal.close();

      Swal.fire({
        icon: "error",
        title: "Payment Error",
        text: "Something went wrong. Please try again.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
    } finally {
      setLoader(false);
    }
  };

  // Closes a ticket whose selected rate is $0.00 through the no-charge (courtesy)
  // endpoint so the POS terminal is bypassed. The rate name, employee and time
  // are recorded in the transaction notes.
  const handleZeroRateCheckout = async () => {
    const rateName = effectiveOther
      ? otherName || parseLocationName(placeToVisit) || "Custom Rate"
      : selectedTransactionType?.name || "Unknown Rate";

    setLoader(true);

    try {
      const result = await submitCourtesyRequest(
        form.notes?.trim() || "",
        undefined,
        rateName,
      );

      if (result?.result?.status === "200" || result?.result?.status === 200) {
        setOpen(false);
        setReloadPageData(true);

        Swal.fire({
          icon: "success",
          title: "Checkout Complete",
          html: `
            <p>Rate: <strong>${rateName}</strong> ($0.00)</p>
            <p class="mt-2 text-sm text-gray-500">Processed by: <strong>${
              result?.processedBy || accountUser || "Unknown"
            }</strong></p>
          `,
          showConfirmButton: false,
          timer: 2500,
        });

        resetForm();
      } else {
        Swal.fire({
          icon: "error",
          title: "Checkout Failed",
          text:
            result?.result?.message ||
            "Could not close the ticket. Please try again.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
      }
    } catch (error) {
      console.error("Error submitting $0 rate checkout:", error);
      Swal.close();
      Swal.fire({
        icon: "error",
        title: "Checkout Error",
        text: "Something went wrong. Please try again.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
    } finally {
      setLoader(false);
    }
  };

  // Shared request for every flow that closes a ticket without payment
  const submitCourtesyRequest = async (
    reason: string,
    authorizedBy?: string,
    rateName?: string,
  ) => {
    const resolvedLat = locationMode === "manual" ? latitude : ctxLatitude;
    const resolvedLng = locationMode === "manual" ? longitude : ctxLongitude;

    const res = await fetch("/api/valetTransaction/courtesy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ticketId,
        reason,
        givenBy: accountUser || "Unknown",
        authorizedBy,
        rateName,
        givenAt: formatDate(new Date()),
        propertyId,
        pin: form?.pin,
        latitude: resolvedLat ?? 0,
        longitude: resolvedLng ?? 0,
      }),
    });

    return res.json();
  };

  const handleAuthorizedCourtesy = async () => {
    const authorizedBy = courtesyAudit?.changedBy || "Unknown";
    const reason = form.notes?.trim() || "";

    setCourtesyLoading(true);

    try {
      const result = await submitCourtesyRequest(reason, authorizedBy);

      if (result?.result?.status === "200") {
        setOpen(false);
        setReloadPageData(true);

        Swal.fire({
          icon: "success",
          title: "Courtesy Applied",
          html: `
            <p>The valet fee has been waived.</p>
            <p class="mt-2 text-sm text-gray-500">Authorized by: <strong>${authorizedBy}</strong></p>
            <p class="text-sm text-gray-500">Processed by: <strong>${
              result?.processedBy || accountUser || "Unknown"
            }</strong></p>
          `,
          showConfirmButton: false,
          timer: 3000,
        });

        resetForm();
      } else {
        Swal.fire({
          icon: "error",
          title: "Courtesy Failed",
          text:
            result?.result?.message ||
            "Could not apply courtesy. Please try again.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
      }
    } catch (error) {
      console.error("Courtesy error:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Something went wrong.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
    } finally {
      setCourtesyLoading(false);
    }
  };

  const handleCourtesy = async () => {
    if (!form?.pin || form.pin.length !== 4) {
      Swal.fire({
        icon: "warning",
        title: "PIN Required",
        text: "Please enter your 4-digit PIN before continuing.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    const { value: reason, isConfirmed } = await Swal.fire({
      title: "Give Courtesy",
      html: `
        <p class="text-sm text-gray-600 mb-3">This ticket will be waived. Please provide a reason.</p>
        <textarea id="courtesy-reason" class="swal2-textarea w-full" placeholder="Enter reason for courtesy..." rows="3" style="width:100%;padding:8px;border:1px solid #ccc;border-radius:4px;font-size:14px;"></textarea>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Apply Courtesy",
      confirmButtonColor: getPrimaryThemeColor(),
      cancelButtonText: "Cancel",
      preConfirm: () => {
        const el = document.getElementById(
          "courtesy-reason",
        ) as HTMLTextAreaElement;
        const val = el?.value?.trim();

        if (!val) {
          Swal.showValidationMessage(
            "A reason is required to apply a courtesy.",
          );
          return false;
        }

        return val;
      },
    });

    if (!isConfirmed || !reason) return;

    setCourtesyLoading(true);

    try {
      const result = await submitCourtesyRequest(reason);

      if (result?.result?.status === "200") {
        setOpen(false);
        setReloadPageData(true);

        Swal.fire({
          icon: "success",
          title: "Courtesy Applied",
          html: `
            <p>The valet fee has been waived.</p>
            <p class="mt-2 text-sm text-gray-500">Reason: <em>${reason}</em></p>
            <p class="text-sm text-gray-500">Given by: <strong>${
              result?.processedBy || accountUser || "Unknown"
            }</strong></p>
          `,
          showConfirmButton: false,
          timer: 3000,
        });

        resetForm();
      } else {
        Swal.fire({
          icon: "error",
          title: "Courtesy Failed",
          text:
            result?.result?.message ||
            "Could not apply courtesy. Please try again.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
      }
    } catch (error) {
      console.error("Courtesy error:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Something went wrong.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
    } finally {
      setCourtesyLoading(false);
    }
  };

  const handleRoomCharge = async () => {
    if (!form?.pin || form.pin.length !== 4) {
      Swal.fire({
        icon: "warning",
        title: "PIN Required",
        text: "Please enter your 4-digit PIN before continuing.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
      return;
    }

    const roomInfo = parseLocationName(placeToVisit) || "Room Charge";

    const { isConfirmed } = await Swal.fire({
      title: "Confirm Room Charge",
      html: `<p class="text-sm text-gray-600">This ticket will be processed as <strong>${roomInfo}</strong>.</p>
             <p class="text-sm text-gray-600 mt-2">No payment will be charged at the valet station.</p>`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Confirm Room Charge",
      confirmButtonColor: getPrimaryThemeColor(),
      cancelButtonText: "Cancel",
    });

    if (!isConfirmed) return;

    setRoomChargeLoading(true);

    try {
      const result = await submitCourtesyRequest(roomInfo);

      if (result?.result?.status === "200") {
        setOpen(false);
        setReloadPageData(true);

        Swal.fire({
          icon: "success",
          title: "Room Charge Applied",
          html: `<p>${roomInfo}</p>
                 <p class="text-sm text-gray-500 mt-1">Processed by: <strong>${result?.processedBy || accountUser || "Unknown"}</strong></p>`,
          showConfirmButton: false,
          timer: 3000,
        });

        resetForm();
      } else {
        Swal.fire({
          icon: "error",
          title: "Room Charge Failed",
          text: result?.result?.message || "Could not process room charge. Please try again.",
          confirmButtonColor: getPrimaryThemeColor(),
        });
      }
    } catch (error) {
      console.error("Room Charge error:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Something went wrong.",
        confirmButtonColor: getPrimaryThemeColor(),
      });
    } finally {
      setRoomChargeLoading(false);
    }
  };

  return (
    <div className="overflow-hidden bg-white">
      <form className="space-y-7 p-6" onSubmit={(e) => e.preventDefault()}>
        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-primary transition-colors duration-300">
                Payment Session
              </p>

              <h2 className="mt-2 font-serif text-4xl font-bold tracking-tight text-slate-950">
                Checkout
              </h2>

              <p className="mt-1 text-sm font-medium text-slate-500">
                {isCourtesyCheckout
                  ? "Verify PIN to close this courtesy ticket."
                  : "Select rate, verify PIN, and complete the valet transaction."}
              </p>
            </div>

            <div className="rounded-full border border-(--primary-light) bg-(--primary-soft) px-4 py-2 text-xs font-extrabold text-primary transition-colors duration-300">
              Secure Checkout
            </div>
          </div>
        </div>

        {/* PRE-AUTHORIZED COURTESY NOTICE */}
        {isCourtesyCheckout && (
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-emerald-700">
              <MdCardGiftcard className="h-4 w-4" />
              Courtesy Applied
            </p>

            <p className="mt-2 text-sm font-medium text-slate-700">
              This ticket&apos;s rate was set to <strong>$0.00</strong>. No
              payment will be charged.
            </p>

            <p className="mt-2 text-xs font-semibold text-slate-500">
              Authorized by{" "}
              <span className="font-extrabold text-slate-800">
                {courtesyAudit?.changedBy || "Not recorded"}
              </span>
              {courtesyAudit?.changedAt && (
                <>
                  {" · "}
                  {formatDate(courtesyAudit.changedAt)?.split(" ")[0]}{" "}
                  {formatHour(courtesyAudit.changedAt)}
                </>
              )}
            </p>
          </section>
        )}

        {/* TRANSACTION TYPE / RATE SELECTION — hidden once the first split payment is done or for a pre-authorized courtesy */}
        {!isCourtesyCheckout && !(splitEnabled && splitPhase === "second") && <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
              <MdOutlineReceiptLong className="text-primary transition-colors duration-300" />
              Select Rate
            </h3>

            {!effectiveOther && selectedTransactionType && (
              <span className="rounded-full bg-(--primary-soft) px-3 py-1 text-xs font-extrabold text-primary transition-colors duration-300">
                {selectedTransactionType.name}
              </span>
            )}

            {effectiveOther && (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-700">
                {isRoomChargeCheckout
                  ? "Room Charge"
                  : isCourtesyCheckout
                    ? "Courtesy"
                    : "Other"}
              </span>
            )}
          </div>

          {!showExistingRates && transactionTypes.length === 0 && !isOtherCheckout ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-sm font-semibold text-slate-400">
              No transaction types found.
            </div>
          ) : (
            <div className="space-y-3">
              {!showExistingRates ? (
                <>
                  {/* Custom Rate Card */}
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
                    <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-amber-700">
                      Custom Rate
                    </p>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">
                          Name
                        </label>
                        <input
                          type="text"
                          value={otherName}
                          onChange={(e) => setOtherName(e.target.value)}
                          placeholder="Other"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none transition
                          focus:border-primary focus:ring-2 focus:ring-(--primary-soft)"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">
                          Price
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">$</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={otherPrice}
                            onChange={(e) => setOtherPrice(e.target.value)}
                            placeholder="0.00"
                            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-7 pr-3.5 text-sm font-bold text-slate-900 outline-none transition
                            focus:border-primary focus:ring-2 focus:ring-(--primary-soft)"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Taxable Toggle */}
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400">
                        Taxable
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtherTaxable(!otherTaxable)}
                        className={`relative h-6 w-11 cursor-pointer rounded-full transition-colors duration-200 ${
                          otherTaxable ? "bg-primary" : "bg-slate-300"
                        }`}
                      >
                        <span
                          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                            otherTaxable ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    {otherTaxable && otherPriceNum > 0 && (
                      <p className="mt-2 text-xs font-medium text-slate-400">
                        Base sent: ${totalAmount.toFixed(2)} + tax = ${otherPriceNum.toFixed(2)}
                      </p>
                    )}
                  </div>

                  {/* Switch to existing rates */}
                  {transactionTypes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowExistingRates(true);
                        setUseCustomRate(false);
                        setForm((prev) => ({ ...prev, paymentMethod: "", transactionTypeId: 0, value: 0 }));
                      }}
                      className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-500 transition hover:border-(--primary-light) hover:text-primary"
                    >
                      Or select an existing rate
                      <MdExpandMore className="h-4 w-4" />
                    </button>
                  )}
                </>
              ) : (
                <>
                  {/* Existing Rates */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {transactionTypes.map((option) => {
                      const active = !useCustomRate && form.paymentMethod === option.name;
                      const optionTotal = calcDisplayTotal(Number(option.value) || 0, option.taxable);

                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setUseCustomRate(false);
                            setForm((prev) => ({
                              ...prev,
                              paymentMethod: option.name,
                              transactionTypeId: Number(option.id),
                              value: option.value,
                            }));
                          }}
                          className={`group flex cursor-pointer items-center justify-between rounded-2xl border p-4 text-left transition-all duration-300 ${
                            active
                              ? "border-(--primary-light) bg-(--primary-soft) shadow-[0_12px_30px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                              : "border-slate-200 bg-white hover:border-(--primary-light) hover:bg-(--primary-soft)"
                          }`}
                        >
                          <div>
                            <p className={`text-sm font-extrabold transition-colors duration-300 ${active ? "text-primary" : "text-slate-900"}`}>
                              {option.name}
                            </p>
                            <p className="mt-1 text-xs font-medium text-slate-400">
                              {option.taxable ? "Taxable rate" : "Flat rate"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className={`text-lg font-black transition-colors duration-300 ${active ? "text-primary" : "text-slate-900"}`}>
                              ${option.value.toFixed(2)}
                            </p>
                            {option.taxable && (
                              <p className="text-xs font-bold text-slate-400">
                                Total ${optionTotal.toFixed(2)}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Switch to custom rate */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowExistingRates(false);
                      setUseCustomRate(true);
                      setForm((prev) => ({ ...prev, paymentMethod: "", transactionTypeId: 0, value: 0 }));
                    }}
                    className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-500 transition hover:border-amber-300 hover:text-amber-700"
                  >
                    Use custom rate
                    <MdExpandMore className="h-4 w-4 rotate-180" />
                  </button>
                </>
              )}
            </div>
          )}
        </section>}

        {/* PAYMENT METHOD — not needed for a pre-authorized courtesy or a $0.00 rate */}
        {!isCourtesyCheckout && !isZeroRateCheckout && <section>
          <h3 className="mb-3 text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
            Payment Method
          </h3>

          <div className="flex gap-3">
            {PAYMENT_METHODS.map((method) => {
              const active = selectedPaymentMethod === method.key;

              return (
                <button
                  key={method.key}
                  type="button"
                  onClick={() => {
                    setSelectedPaymentMethod(method.key);
                    if (method.key === "ecr") setTip(0);
                  }}
                  className={`flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border text-sm font-extrabold transition-all duration-300 ${
                    active
                      ? "border-primary bg-primary text-white shadow-[0_10px_24px_color-mix(in_srgb,var(--primary)_26%,transparent)]"
                      : "border-slate-200 bg-white text-slate-700 hover:border-(--primary-light) hover:bg-(--primary-soft) hover:text-primary"
                  }`}
                >
                  {method.icon}
                  {method.label}
                </button>
              );
            })}
          </div>

          {/* SPLIT PAYMENT TOGGLE */}
          {selectedTransactionType && (
            <div className="mt-3">
              <button
                type="button"
                disabled={splitPhase === "second"}
                onClick={() => {
                  const next = !splitEnabled;
                  setSplitEnabled(next);
                  if (!next) {
                    setSplitFirstAmount("");
                    setSplitPhase("first");
                    setSplitFirstPaid(0);
                  }
                }}
                className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-xs font-extrabold transition-all duration-300 ${
                  splitEnabled
                    ? "border-primary bg-primary text-white shadow-[0_8px_20px_color-mix(in_srgb,var(--primary)_24%,transparent)]"
                    : "border-slate-200 bg-white text-slate-600 hover:border-(--primary-light) hover:bg-(--primary-soft) hover:text-primary"
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <MdCallSplit className="h-4 w-4" />
                Split Payment
              </button>
            </div>
          )}

          {/* SPLIT PAYMENT INPUTS */}
          {splitEnabled && selectedTransactionType && (
            <div className="mt-3 space-y-3 rounded-2xl border border-(--primary-light) bg-(--primary-soft) p-4 transition-colors duration-300">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">
                Split Payment — Total: ${displayTotal.toFixed(2)}
              </p>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  1st Payment Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={roundToTwo(displayTotal - 0.01)}
                  placeholder="0.00"
                  value={splitPhase === "second" ? splitFirstPaid.toFixed(2) : splitFirstAmount}
                  disabled={splitPhase === "second"}
                  onChange={(e) => setSplitFirstAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 outline-none transition focus:border-primary focus:ring-4 focus:ring-(--primary-soft) disabled:bg-slate-100 disabled:text-slate-400"
                />
                {splitPhase === "second" && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Paid
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  2nd Payment Amount (Remaining)
                </label>
                <input
                  type="text"
                  disabled
                  value={
                    splitPhase === "second"
                      ? `$${splitSecondAmount.toFixed(2)}`
                      : splitFirstAmount && parseFloat(splitFirstAmount) > 0 && parseFloat(splitFirstAmount) < displayTotal
                        ? `$${roundToTwo(displayTotal - parseFloat(splitFirstAmount)).toFixed(2)}`
                        : "$0.00"
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-bold text-slate-500 outline-none"
                />
                {splitPhase === "second" && (
                  <p className="mt-1 text-[10px] font-bold text-amber-600">
                    Pending — Submit to complete
                  </p>
                )}
              </div>
            </div>
          )}
        </section>}

        {/* TERMINAL SELECTION — only for card/athm */}
        {!isCourtesyCheckout &&
          !isZeroRateCheckout &&
          (selectedPaymentMethod === "ecr" ||
          selectedPaymentMethod === "athm") && (
          <section>
            <h3 className="mb-3 text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
              Terminal
            </h3>

            {terminals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-sm font-semibold text-slate-400">
                No terminals configured for this property.
              </div>
            ) : terminals.length === 1 ? (
              <div className="flex items-center gap-3 rounded-2xl border border-(--primary-light) bg-(--primary-soft) p-4 transition-colors duration-300">
                <FaCreditCard className="text-primary transition-colors duration-300" />
                <div>
                  <p className="text-sm font-extrabold text-slate-800">
                    {terminals[0].name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {terminals[0].is_default
                      ? "Default terminal"
                      : "Auto-selected (only terminal)"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {terminals.map((terminal) => {
                  const active = selectedTerminalId === terminal.id;

                  return (
                    <button
                      key={terminal.id}
                      type="button"
                      onClick={() => setSelectedTerminalId(terminal.id)}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-300 ${
                        active
                          ? "border-(--primary-light) bg-(--primary-soft) shadow-[0_10px_24px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                          : "border-slate-200 bg-white hover:border-(--primary-light) hover:bg-(--primary-soft)"
                      }`}
                    >
                      <FaCreditCard
                        className={`h-4 w-4 transition-colors duration-300 ${
                          active ? "text-primary" : "text-slate-400"
                        }`}
                      />
                      <div>
                        <p className="text-sm font-extrabold text-slate-800">
                          {terminal.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {terminal.terminal_id}
                          {terminal.is_default && " — Default"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* RECEIPT PREFERENCES */}
        {/* {(selectedPaymentMethod === "ecr" ||
          selectedPaymentMethod === "athm") && (
          <section>
            <h3 className="mb-3 text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
              Receipt
            </h3>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {RECEIPT_OPTIONS.map((opt) => {
                const active = receiptOutput === opt.key;

                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setReceiptOutput(opt.key)}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all duration-300 cursor-pointer ${
                      active
                        ? "border-primary bg-primary text-white shadow-[0_8px_20px_color-mix(in_srgb,var(--primary)_24%,transparent)]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-(--primary-light) hover:bg-(--primary-soft) hover:text-primary"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {(receiptOutput === "html" || receiptOutput === "both") && (
              <div className="mt-3">
                <input
                  type="email"
                  placeholder="Receipt email (optional)"
                  value={receiptEmail === "no" ? "" : receiptEmail}
                  onChange={(e) => setReceiptEmail(e.target.value || "no")}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition 
                  focus:border-primary focus:ring-4 focus:ring-(--primary-soft)"
                />
              </div>
            )}
          </section>
        )} */}

        {/* TIP — hidden for ECR (terminal handles tips) */}
        {selectedPaymentMethod === "p2p" && (
          <section>
            <h3 className="mb-3 text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
              Tip (Optional)
            </h3>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {[0, 1, 2, 3, 5].map((amount) => {
                const active = tip === amount;

                return (
                  <button
                    key={amount}
                    type="button"
                    onClick={() => setTip(amount)}
                    className={`rounded-xl border px-3 py-2 text-sm font-bold transition-all duration-300 cursor-pointer ${
                      active
                        ? "border-primary bg-primary text-white shadow-[0_8px_20px_color-mix(in_srgb,var(--primary)_24%,transparent)]"
                        : "border-slate-200 bg-white text-slate-600 hover:border-(--primary-light) hover:bg-(--primary-soft) hover:text-primary"
                    }`}
                  >
                    {amount === 0 ? "None" : `$${amount}`}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* INTERNAL NOTES */}
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
            Internal Notes
            {effectiveOther && otherPriceNum === 0 && !isNoChargeCheckout && (
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] text-red-600 ring-1 ring-red-200">
                Required
              </span>
            )}
          </h3>

          <textarea
            name="notes"
            value={form.notes || ""}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, notes: e.target.value }))
            }
            placeholder={
              effectiveOther && otherPriceNum === 0 && !isNoChargeCheckout
                ? "Required — document why this ticket has no cost..."
                : "Add any special handling instructions or transaction notes..."
            }
            className={`h-24 w-full resize-none rounded-2xl border bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-primary focus:ring-4 focus:ring-(--primary-soft) ${
              effectiveOther && otherPriceNum === 0 && !isNoChargeCheckout && (!form.notes || !form.notes.trim())
                ? "border-red-300"
                : "border-slate-200"
            }`}
          />
        </section>

        {/* COURTESY — ADMIN ONLY (already applied on a pre-authorized courtesy) */}
        {isAdmin && !isCourtesyCheckout && (
          <section className="rounded-2xl border border-(--primary-light) bg-(--primary-soft) p-4 transition-colors duration-300">
            <button
              type="button"
              onClick={handleCourtesy}
              disabled={courtesyLoading || !form?.pin || form.pin.length !== 4}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-primary text-sm font-extrabold text-white shadow-[0_12px_28px_color-mix(in_srgb,var(--primary)_28%,transparent)] transition-all duration-300 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MdCardGiftcard className="h-4 w-4" />
              {courtesyLoading ? "Applying..." : "Give Courtesy"}
            </button>

            <p className="mt-2 text-center text-xs font-medium text-slate-500">
              Admin only — requires a reason and valid PIN.
            </p>
          </section>
        )}

        {/* SECURITY PIN */}
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.18em] text-slate-700">
            <RiSecurePaymentFill className="text-primary transition-colors duration-300" />
            Security PIN
          </h3>

          <FormInput
            name="pin"
            type="password"
            inputMode="numeric"
            placeholder="4-digit PIN"
            icon={<MdPassword className="h-4 w-4" />}
            value={form?.pin || ""}
            onChange={(e) => {
              const val = e.target.value;
              if (/^\d{0,4}$/.test(val)) {
                setForm((prev) => ({ ...prev, pin: val }));
              }
            }}
            required
            showPasswordToggle
            showPassword={showPin}
            setShowPassword={setShowPin}
            missing={missingFields.includes("pin")}
            onClear={() => setForm((prev) => ({ ...prev, pin: "" }))}
          />

          <p className="mt-2 text-xs font-medium text-slate-400">
            Required for vehicle retrieval verification.
          </p>
        </section>
      </form>

      {/* STICKY FOOTER */}
      <div className="sticky bottom-0 border-t border-slate-200 bg-white/95 p-5 backdrop-blur-xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-500">
              {splitEnabled && splitPhase === "second"
                ? "Remaining Balance"
                : splitEnabled && splitPhase === "first"
                  ? "1st Payment"
                  : "Total Balance"}
            </p>

            <p className="font-serif text-4xl font-bold text-slate-950">
              {splitEnabled && splitPhase === "second"
                ? `$${splitSecondAmount.toFixed(2)}`
                : splitEnabled && splitPhase === "first" && splitFirstAmount && parseFloat(splitFirstAmount) > 0
                  ? `$${parseFloat(splitFirstAmount).toFixed(2)}`
                  : `$${(displayTotal + tip).toFixed(2)}`}
            </p>
            <span className="ml-2 text-xs font-medium text-slate-500 font-serif float-right">
              {splitEnabled
                ? `of $${displayTotal.toFixed(2)} total`
                : isCourtesyCheckout
                  ? "courtesy"
                  : `${(effectiveOther ? otherTaxable : selectedTransactionType?.taxable) ? "incl. tax" : "flat rate"}${tip > 0 ? " + tip" : ""}`}
            </span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-14 rounded-2xl border border-slate-200 bg-white px-8 text-sm font-extrabold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            >
              Back
            </button>

            <button
              onClick={handleSubmit}
              type="button"
              disabled={
                loader ||
                roomChargeLoading ||
                courtesyLoading ||
                !propertyId ||
                (!isNoChargeCheckout && !effectiveOther && !form?.paymentMethod) ||
                (!isNoChargeCheckout && !selectedPaymentMethod) ||
                !form?.pin ||
                form.pin.length !== 4
              }
              className="h-14 cursor-pointer rounded-2xl bg-primary px-10 text-sm font-extrabold text-white shadow-[0_14px_32px_color-mix(in_srgb,var(--primary)_28%,transparent)] transition-all duration-300 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loader || roomChargeLoading || courtesyLoading
                ? "Processing..."
                : isRoomChargeCheckout
                  ? "Submit Room Charge"
                  : isCourtesyCheckout
                    ? "Submit Courtesy"
                    : isZeroRateCheckout
                    ? "Complete Checkout ($0.00)"
                    : splitEnabled && splitPhase === "second"
                    ? "Submit 2nd Payment"
                    : splitEnabled && splitPhase === "first"
                      ? "Submit 1st Payment"
                      : "Submit Payment"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
