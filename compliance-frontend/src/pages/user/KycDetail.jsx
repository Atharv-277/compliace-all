import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

export default function KycDetail() {
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [kyc, setKyc] = useState(null);
  const [viewerSrc, setViewerSrc] = useState(null);

  useEffect(() => {
    const submitted = location.state?.kycResult;
    const images = location.state?.images;

    if (!submitted || !images) {
      setLoading(false);
      return;
    }

    // 🔑 ML-DRIVEN STATUS MAPPING
    const status =
      submitted.final_status === "AUTO_APPROVED"
        ? "Verified"
        : submitted.final_status === "AUTO_REJECTED"
        ? "Rejected"
        : "Under Review";

    setKyc({
      userName: submitted.document_data?.name || "User",
      status,
      riskScore: submitted.risk_score,

      documents: {
        idProof: images.front,
        addressProof: images.address,
        selfie: images.selfie,
      },

      extracted: {
        name: submitted.document_data?.name || "—",
        idNumber: submitted.document_data?.pan || "—",
        address: submitted.document_data?.address || "—",
      },
    });

    setLoading(false);
  }, [location.state]);

  if (loading) return <div className="p-6">Loading KYC…</div>;
  if (!kyc) return <div className="p-6">No KYC data available</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* HEADER */}
        <div>
          <h1 className="text-2xl font-bold">{kyc.userName}</h1>
          <p className="text-sm text-gray-500 mt-1">
            KYC Status: <StatusBadge status={kyc.status} />
          </p>
          <p className="text-xs text-gray-400 mt-1">
            System Risk Score: <strong>{kyc.riskScore}</strong>
          </p>
        </div>

        {/* INFO NOTE */}
        <div
          className={`text-sm p-4 rounded ${
            kyc.status === "Rejected"
              ? "bg-red-50 text-red-700"
              : kyc.status === "Verified"
              ? "bg-green-50 text-green-700"
              : "bg-blue-50 text-blue-700"
          }`}
        >
          {kyc.status === "Verified" &&
            "Your identity has been successfully verified by the system."}
          {kyc.status === "Rejected" &&
            "Your KYC was rejected due to high risk detected by the automated system."}
          {kyc.status === "Under Review" &&
            "Your documents are being reviewed due to medium risk."}
        </div>

        {/* DOCUMENTS */}
        <section className="bg-white p-6 rounded shadow">
          <h2 className="font-semibold mb-4">Uploaded Documents</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <DocThumb
              title="ID Proof (PAN)"
              src={kyc.documents.idProof}
              onView={setViewerSrc}
            />
            <DocThumb
              title="Address Proof"
              src={kyc.documents.addressProof}
              onView={setViewerSrc}
            />
            <DocThumb
              title="Selfie"
              src={kyc.documents.selfie}
              onView={setViewerSrc}
            />
          </div>
        </section>

        {/* EXTRACTED DETAILS */}
        <section className="bg-white p-6 rounded shadow">
          <h2 className="font-semibold mb-4">Extracted Details (OCR)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Full Name" value={kyc.extracted.name} />
            <Field label="ID Number (PAN)" value={kyc.extracted.idNumber} />
            <Field label="Address" value={kyc.extracted.address} />
          </div>
        </section>
      </div>

      {/* IMAGE VIEWER */}
      {viewerSrc && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-50"
          onClick={() => setViewerSrc(null)}
        >
          <img
            src={viewerSrc}
            alt="preview"
            className="max-h-[90vh] max-w-[90vw] rounded"
          />
        </div>
      )}
    </div>
  );
}

/* ---------------- COMPONENTS ---------------- */

function DocThumb({ title, src, onView }) {
  return (
    <div
      className="border rounded cursor-pointer hover:shadow"
      onClick={() => src && onView(src)}
    >
      <div className="text-sm p-2 bg-gray-100 font-medium">{title}</div>
      <div className="h-40 flex items-center justify-center">
        {src ? (
          <img src={src} alt={title} className="max-h-full" />
        ) : (
          <span className="text-sm text-gray-400">No file uploaded</span>
        )}
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="font-medium">{value || "—"}</div>
    </div>
  );
}

function StatusBadge({ status }) {
  const color =
    status === "Verified"
      ? "bg-green-100 text-green-700"
      : status === "Rejected"
      ? "bg-red-100 text-red-700"
      : "bg-yellow-100 text-yellow-700";

  return (
    <span className={`px-2 py-1 rounded text-xs font-medium ${color}`}>
      {status}
    </span>
  );
}
