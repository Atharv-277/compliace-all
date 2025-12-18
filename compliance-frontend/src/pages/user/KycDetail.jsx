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

    setKyc({
      userName: submitted.document_data?.name || "User",

      status: submitted.final_status,

      documents: {
        frontUrl: images.front,
        addressProofUrl: images.address,
        selfieUrl: images.selfie,
      },

      extracted: {
        name: submitted.document_data?.name || "—",

        idNumber:
          submitted.document_data?.pan ||
          "—",

        address:
          submitted.document_data?.address ||
          submitted.address_verification?.bill_address ||
          "—",

        rawOcrText:
          submitted.document_data?.raw_text
            ? submitted.document_data.raw_text
            : JSON.stringify(submitted.document_data, null, 2),
      },

      faceMatch: {
        score: submitted.selfie_verification?.similarity || 0,
        verdict: submitted.selfie_verification?.status || "NOT_RUN",
      },
    });

    setLoading(false);
  }, [location.state]);

  if (loading) return <div className="p-6">Loading KYC…</div>;
  if (!kyc) return <div className="p-6">No KYC data</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* HEADER */}
        <div>
          <h1 className="text-2xl font-bold">{kyc.userName}</h1>
          <p className="text-sm text-gray-500">Status: {kyc.status}</p>
        </div>

        {/* DOCUMENTS */}
        <section className="bg-white p-6 rounded shadow">
          <h2 className="font-semibold mb-4">Uploaded Documents</h2>
          <div className="grid grid-cols-3 gap-4">
            <DocThumb title="ID Proof" src={kyc.documents.frontUrl} onView={setViewerSrc} />
            <DocThumb title="Address Proof" src={kyc.documents.addressProofUrl} onView={setViewerSrc} />
            <DocThumb title="Selfie" src={kyc.documents.selfieUrl} onView={setViewerSrc} />
          </div>
        </section>

        {/* EXTRACTED DATA */}
        <section className="bg-white p-6 rounded shadow">
          <h2 className="font-semibold mb-4">Extracted Information</h2>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Name" value={kyc.extracted.name} />
            <Field label="ID Number" value={kyc.extracted.idNumber} />
            <Field label="Address" value={kyc.extracted.address} />
          </div>

          <pre className="mt-4 p-3 bg-gray-100 text-xs rounded overflow-auto">
            {kyc.extracted.rawOcrText}
          </pre>
        </section>

        {/* FACE MATCH */}
        <section className="bg-white p-6 rounded shadow">
          <h2 className="font-semibold mb-2">Face Verification</h2>
          <p>
            Similarity: {(kyc.faceMatch.score * 100).toFixed(2)}% —{" "}
            {kyc.faceMatch.verdict}
          </p>
        </section>
      </div>

      {/* IMAGE VIEWER */}
      {viewerSrc && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center"
          onClick={() => setViewerSrc(null)}
        >
          <img src={viewerSrc} alt="preview" className="max-h-[90vh]" />
        </div>
      )}
    </div>
  );
}

/* ---------------- COMPONENTS ---------------- */

function DocThumb({ title, src, onView }) {
  return (
    <div className="border rounded cursor-pointer" onClick={() => src && onView(src)}>
      <div className="text-sm p-2 bg-gray-100">{title}</div>
      <div className="h-40 flex items-center justify-center">
        {src ? <img src={src} className="max-h-full" /> : <span>No file</span>}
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
