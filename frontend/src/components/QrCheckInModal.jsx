import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, Loader2, QrCode, X } from "lucide-react";
import { apiPost } from "../services/api";

export default function QrCheckInModal({
  open,
  token,
  onClose,
  onSuccess,
  onUnauthorized,
}) {
  const [appointmentNo, setAppointmentNo] = useState("");
  const [verificationToken, setVerificationToken] = useState("");
  const [rawInput, setRawInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  if (!open) return null;

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCameraScan() {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser. Use manual entry below.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      if ("BarcodeDetector" in window) {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const scanTick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              handleRawPayloadChange(codes[0].rawValue);
              stopCamera();
              return;
            }
          } catch {
            // Continue scanning
          }
          if (streamRef.current) requestAnimationFrame(scanTick);
        };
        requestAnimationFrame(scanTick);
      } else {
        setCameraError(
          "Camera preview active, but automatic QR decoding is unavailable in this browser. Enter the verification code manually."
        );
      }
    } catch {
      setCameraError(
        "Camera permission denied or no camera detected. Use manual verification entry below."
      );
    }
  }

  function handleRawPayloadChange(value) {
    setRawInput(value);
    setError("");
    try {
      const parsed = JSON.parse(value);
      if (parsed?.appointmentNo) setAppointmentNo(parsed.appointmentNo);
      if (parsed?.token) setVerificationToken(parsed.token);
    } catch {
      // Not JSON — user may be typing manually
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    if (!appointmentNo.trim() || !verificationToken.trim() || submitting) return;

    setSubmitting(true);
    setError("");
    try {
      const res = await apiPost(
        "/appointments/verify-qr",
        {
          appointmentNo: appointmentNo.trim(),
          token: verificationToken.trim(),
        },
        { token }
      );
      stopCamera();
      if (res?.data) {
        onSuccess(res.data);
      }
      setAppointmentNo("");
      setVerificationToken("");
      setRawInput("");
    } catch (err) {
      if (err?.status === 401) {
        stopCamera();
        onUnauthorized();
        return;
      }
      setError(err?.message || "QR verification failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header modal-header-between">
          <div className="detail-with-icon">
            <QrCode size={22} />
            <div>
              <h2 id="qr-modal-title" className="modal-title">
                QR Appointment Check-In
              </h2>
              <p className="modal-subtitle">
                Scan patient pass QR or enter the verification code manually.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close QR scanner"
          >
            <X size={18} />
          </button>
        </div>

        <div className="qr-camera-bar">
          {!cameraActive ? (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={startCameraScan}
            >
              <Camera size={15} />
              <span>Start Camera Scan</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={stopCamera}
            >
              <span>Stop Camera</span>
            </button>
          )}
        </div>

        {cameraActive && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="qr-video-preview"
          />
        )}

        {cameraError && (
          <div className="form-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{cameraError}</span>
          </div>
        )}

        {error && (
          <div className="form-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="login-form">
          <div className="form-group">
            <label htmlFor="qr-raw" className="form-label">
              Paste QR JSON Payload (Optional)
            </label>
            <input
              id="qr-raw"
              type="text"
              className="form-input"
              placeholder='{"appointmentNo":"MS...","token":"..."}'
              value={rawInput}
              onChange={(e) => handleRawPayloadChange(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="qr-appt-no" className="form-label">
              Appointment Number
            </label>
            <input
              id="qr-appt-no"
              type="text"
              className="form-input"
              placeholder="MS..."
              value={appointmentNo}
              onChange={(e) => setAppointmentNo(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="qr-token" className="form-label">
              Verification Token
            </label>
            <input
              id="qr-token"
              type="text"
              className="form-input"
              placeholder="Enter 48-char verification code from PDF pass"
              value={verificationToken}
              onChange={(e) => setVerificationToken(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                stopCamera();
                onClose();
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={
                !appointmentNo.trim() || !verificationToken.trim() || submitting
              }
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>Verifying…</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>Verify &amp; Check In</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
