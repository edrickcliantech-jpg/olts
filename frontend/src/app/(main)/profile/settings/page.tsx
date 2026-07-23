"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Modal } from "@/components/ui/Modal";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { getProfile, updateProfile, changePassword, uploadAvatar } from "@/services/profile";
import { useAuth } from "@/hooks/useAuth";
import type { Profile } from "@/types";

const PHOTO_FILTER = "contrast(1.05) saturate(1.1) brightness(1.03)";

function getPasswordStrength(pw: string): { label: string; color: string; width: string; score: number } {
  if (!pw) return { label: "", color: "", width: "0%", score: 0 };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: "Weak", color: "bg-red-500", width: "20%", score };
  if (score === 2) return { label: "Fair", color: "bg-orange-500", width: "40%", score };
  if (score === 3) return { label: "Good", color: "bg-yellow-500", width: "60%", score };
  if (score === 4) return { label: "Strong", color: "bg-lime-500", width: "80%", score };
  return { label: "Very Strong", color: "bg-green-500", width: "100%", score };
}

const EyeIcon = () => (
  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
  </svg>
);

const EyeOffIcon = () => (
  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
  </svg>
);

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editMode, setEditMode] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState("");

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const strength = getPasswordStrength(newPassword);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"environment" | "user">("user");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraFlash, setCameraFlash] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const [pwMsg, setPwMsg] = useState("");

  useEffect(() => {
    getProfile().then((p) => {
      setProfile(p);
      setUsername(p.username);
      setDisplayName(p.display_name || "");
      setEmail(p.email || "");
      setRole(p.role);
      updateUser({
        id: p.id,
        username: p.username,
        role: p.role,
        display_name: p.display_name,
        avatar_url: p.avatar_url,
      });
    })
      .catch(() => setError("Failed to load profile"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg("");
    try {
      const updated = await updateProfile({
        username,
        display_name: displayName || null,
        email: email || null,
        role,
      });
      setProfile(updated);
      setEditMode(false);
      setSaveMsg("Updated successfully");
      updateUser({
        id: user?.id ?? 0,
        username: updated.username,
        role: updated.role,
        display_name: updated.display_name,
        avatar_url: updated.avatar_url,
      });
      setTimeout(() => setSaveMsg(""), 3000);
    } catch {
      setSaveMsg("Failed to update");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setAvatarMsg("");
    try {
      const result = await uploadAvatar(file);
      const updated = { ...profile!, avatar_url: result.avatar_url };
      setProfile(updated);
      updateUser({
        id: user?.id ?? 0,
        username: updated.username,
        role: updated.role,
        display_name: updated.display_name,
        avatar_url: result.avatar_url,
      });
      setAvatarMsg("Avatar updated");
      setTimeout(() => setAvatarMsg(""), 3000);
    } catch {
      setAvatarMsg("Upload failed");
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Cleanup camera streams on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startCamera = useCallback(async (facing: "environment" | "user" = "user") => {
    setCapturedImage(null);
    setCameraFacing(facing);
    stopCameraTracks();
    try {
      // Get the stream first — user sees no delay
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } });
      streamRef.current = stream;
      // Now show the modal (stream is already ready)
      setShowCamera(true);
      // Wait for the video element to mount
      await new Promise<void>((resolve) => {
        const check = () => {
          if (videoRef.current) resolve();
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      });
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play();
    } catch {
      if (facing === "environment") {
        startCamera("user");
      } else {
        setShowCamera(false);
        setAvatarMsg("Camera access denied");
      }
    }
  }, []);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const toggleCamera = useCallback(async () => {
    const next = cameraFacing === "environment" ? "user" : "environment";
    stopCameraTracks();
    await startCamera(next);
  }, [cameraFacing, startCamera, stopCameraTracks]);

  const stopCamera = useCallback(() => {
    stopCameraTracks();
    setShowCamera(false);
    setCapturedImage(null);
  }, [stopCameraTracks]);

  const capturePhoto = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.filter = PHOTO_FILTER;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg");
    setCapturedImage(dataUrl);
    setCameraFlash(true);
    setTimeout(() => setCameraFlash(false), 300);
  }, []);

  const confirmPhoto = useCallback(async () => {
    if (!capturedImage) return;
    setUploadingAvatar(true);
    try {
      const blob = await fetch(capturedImage).then((r) => r.blob());
      const file = new File([blob], "camera.jpg", { type: "image/jpeg" });
      const result = await uploadAvatar(file);
      const updated = { ...profile!, avatar_url: result.avatar_url };
      setProfile(updated);
      updateUser({
        id: user?.id ?? 0,
        username: updated.username,
        role: updated.role,
        display_name: updated.display_name,
        avatar_url: result.avatar_url,
      });
      setAvatarMsg("Avatar updated");
      setTimeout(() => setAvatarMsg(""), 3000);
      setShowAvatarModal(false);
      stopCamera();
    } catch {
      setAvatarMsg("Upload failed");
    } finally {
      setUploadingAvatar(false);
    }
  }, [capturedImage, profile, user, updateUser, stopCamera, uploadAvatar]);

  const retakePhoto = useCallback(() => {
    setCapturedImage(null);
  }, []);

  const handleChangePassword = async () => {
    if (!oldPassword || !newPassword || !confirmPassword) return;
    if (newPassword !== confirmPassword) { setPwMsg("Passwords do not match"); return; }
    if (strength.score <= 2) { setPwMsg("Password is too weak — use mixed case, numbers, and symbols"); return; }
    setChangingPassword(true);
    setPwMsg("");
    try {
      await changePassword(oldPassword, newPassword);
      setPwMsg("Password updated successfully");
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwMsg(""), 3000);
    } catch {
      setPwMsg("Failed — check your current password");
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--border)] border-t-[var(--primary)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-red-500 text-sm">
        {error}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="w-[90%] lg:w-[85%] xl:w-[80%] 2xl:w-[75%] mx-auto my-auto text-sm lg:text-base"
    >
      <Card className="text-[var(--foreground)] font-mono">
        <CardContent className="p-4 sm:p-6 lg:p-8 space-y-6 lg:space-y-8">
          {/* ---------- Top section: avatar + profile info ---------- */}
          <div className="flex flex-col md:flex-row gap-6">
            {/* Left — Avatar */}
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="flex flex-col items-center gap-3 md:pt-2 shrink-0"
            >
              <div className="relative group">
                <motion.button
                  type="button"
                  onClick={() => setShowAvatarModal(true)}
                  whileHover={{ scale: 1.05 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className="h-24 w-24 sm:h-28 sm:w-28 xl:h-32 xl:w-32 rounded-full bg-[var(--primary)] flex items-center justify-center text-white text-2xl sm:text-3xl xl:text-4xl font-semibold overflow-hidden ring-2 ring-[var(--border)] ring-offset-2 ring-offset-[var(--background)] cursor-pointer"
                >
                  {profile?.avatar_url ? (
                    <img src={`http://localhost:8001${profile.avatar_url}`} alt="Avatar" className="h-full w-full object-cover" />
                  ) : (
                    <motion.span
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                    >
                      {(profile?.display_name || profile?.username || "U").slice(0, 2).toUpperCase()}
                    </motion.span>
                  )}
                </motion.button>
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60 opacity-0 group-hover:opacity-100 cursor-pointer transition-all duration-300 pointer-events-none">
                  <span className="text-xs text-white font-medium">Change</span>
                </div>
              </div>
              {avatarMsg && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`text-xs ${avatarMsg === "Avatar updated" || avatarMsg === "Avatar removed" ? "text-green-500" : "text-red-500"}`}
                >
                  {avatarMsg}
                </motion.p>
              )}
              <p className="text-sm font-medium text-[var(--foreground)]">{profile?.display_name || profile?.username}</p>
              <p className="text-xs text-[var(--muted-foreground)] capitalize">{profile?.role}</p>
            </motion.div>

            {/* Right — Profile fields */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
              className="flex-1 min-w-0 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--foreground)] tracking-tight">Profile Information</h2>
                {!editMode ? (
                  <Button variant="primary" size="sm" onClick={() => setEditMode(true)}>Edit</Button>
                ) : (
                  <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600" onClick={() => setEditMode(false)}>Cancel</Button>
                )}
              </div>

              {saveMsg && (
                <p className={`text-sm ${saveMsg === "Updated successfully" ? "text-green-500" : "text-red-500"}`}>
                  {saveMsg}
                </p>
              )}

              <div className="grid gap-5 grid-cols-1 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  value={editMode ? displayName : (profile?.display_name || "")}
                  disabled={!editMode}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  value={editMode ? email : (profile?.email || "")}
                  disabled={!editMode}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Input
                  label="Username"
                  value={editMode ? username : (profile?.username || "")}
                  disabled={!editMode}
                  onChange={(e) => setUsername(e.target.value)}
                />
                <div className="space-y-2">
                  <label className="text-sm font-medium text-[var(--foreground)]">Role</label>
                  <div className="flex h-10 w-full items-center rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm capitalize text-[var(--muted-foreground)]">
                    {role}
                  </div>
                </div>
              </div>

              <div className="flex gap-4 text-xs text-[var(--muted-foreground)]">
                <span>ID: {profile?.id}</span>
                <span>Created: {profile?.created_at ? new Date(profile.created_at).toLocaleString() : "N/A"}</span>
              </div>

              {editMode && (
                <div className="flex justify-end pt-2">
                  <Button onClick={handleSave} loading={saving}>
                    {saving ? "Updating..." : "Save Changes"}
                  </Button>
                </div>
              )}
            </motion.div>
          </div>

          {/* ---------- Divider ---------- */}
          <hr className="border-[var(--border)]" />

          {/* ---------- Password section ---------- */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.2, ease: "easeOut" }}
            className="space-y-4"
          >
            <h2 className="text-base font-semibold text-[var(--foreground)] tracking-tight">Password Settings</h2>
            {pwMsg && (
              <p className={`text-sm ${pwMsg === "Password updated successfully" ? "text-green-500" : "text-red-500"}`}>
                {pwMsg}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--foreground)]">Current Password</label>
                <div className="relative">
                  <input
                    type={showOldPw ? "text" : "password"}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    autoComplete="current-password"
                    className="flex h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 pr-10 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 transition-colors duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPw(!showOldPw)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                    tabIndex={-1}
                  >
                    {showOldPw ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--foreground)]">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPw ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    className="flex h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 pr-10 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 transition-colors duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                    tabIndex={-1}
                  >
                    {showNewPw ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                {newPassword && (
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-[var(--border)] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: strength.width }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className={`h-full rounded-full ${strength.color}`}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[var(--muted-foreground)]">{strength.label}</p>
                      {strength.score <= 2 && (
                        <p className="text-xs text-red-600 dark:text-red-400">Password is too weak — use mixed case, numbers, and symbols</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-[var(--foreground)]">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPw ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    className="flex h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 pr-10 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1 transition-colors duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw(!showConfirmPw)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                    tabIndex={-1}
                  >
                    {showConfirmPw ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                {confirmPassword && newPassword && confirmPassword !== newPassword && (
                  <p className="text-xs text-red-500">Passwords do not match</p>
                )}
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button
                onClick={handleChangePassword}
                loading={changingPassword}
                disabled={!oldPassword || !newPassword || !confirmPassword || strength.score <= 2}
              >
                {changingPassword ? "Updating..." : "Save Changes"}
              </Button>
            </div>
          </motion.div>
        </CardContent>
      </Card>

      {/* Avatar Modal */}
      <Modal
        open={showAvatarModal}
        onClose={() => setShowAvatarModal(false)}
        title="Change Avatar"
        size="sm"
      >
        <div className="flex flex-col items-center gap-4">
          <div className="h-32 w-32 rounded-full bg-[var(--primary)] flex items-center justify-center text-white text-4xl font-semibold overflow-hidden ring-2 ring-[var(--border)]">
            {profile?.avatar_url ? (
              <img src={`http://localhost:8001${profile.avatar_url}`} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              (profile?.display_name || profile?.username || "U").slice(0, 2).toUpperCase()
            )}
          </div>

          <label className="flex items-center gap-2 w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--muted)] cursor-pointer transition-colors">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            Upload from Gallery
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { handleAvatarUpload(e); setShowAvatarModal(false); }} />
          </label>

          <button type="button" onClick={() => startCamera()} className="flex items-center gap-2 w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            Take Photo
          </button>

          {profile?.avatar_url && (
            <button
              type="button"
              onClick={async () => {
                setUploadingAvatar(true);
                try {
                  await updateProfile({ avatar_url: null });
                  const updated = { ...profile, avatar_url: null };
                  setProfile(updated);
                  updateUser({
                    id: user?.id ?? 0,
                    username: updated.username,
                    role: updated.role,
                    display_name: updated.display_name,
                    avatar_url: null,
                  });
                  setAvatarMsg("Avatar removed");
                  setTimeout(() => setAvatarMsg(""), 3000);
                  setShowAvatarModal(false);
                } catch {
                  setAvatarMsg("Failed to remove");
                } finally {
                  setUploadingAvatar(false);
                }
              }}
              className="w-full text-sm text-red-500 hover:text-red-600 py-2 rounded-lg hover:bg-[var(--muted)] transition-colors"
            >
              Remove Avatar
            </button>
          )}

          <Button variant="ghost" className="w-full" onClick={() => setShowAvatarModal(false)}>
            Cancel
          </Button>
        </div>
      </Modal>

      {/* Camera Modal */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {showCamera && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-black"
              onClick={stopCamera}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="relative w-full h-full"
                onClick={(e) => e.stopPropagation()}
              >
              {/* Flash overlay — only visible during flash */}
              <AnimatePresence>
                {cameraFlash && (
                  <motion.div
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-0 z-10 bg-white pointer-events-none"
                  />
                )}
              </AnimatePresence>

                {capturedImage ? (
                  <img src={capturedImage} alt="Captured" className="w-full h-full object-contain bg-black" style={{ filter: PHOTO_FILTER }} />
                ) : (
                  <>
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-contain bg-black" />
                    <canvas ref={canvasRef} className="hidden" />
                  </>
                )}

              {/* Top controls */}
              <div className="absolute top-0 inset-x-0 flex items-center justify-between p-4 bg-gradient-to-b from-black/70 to-transparent z-20">
                <button type="button" onClick={stopCamera} className="text-white/80 hover:text-white text-sm">
                  Cancel
                </button>
                {!capturedImage && (
                  <button
                    type="button"
                    onClick={toggleCamera}
                    className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors"
                    title="Flip camera"
                  >
                    <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Bottom controls */}
              <div className="absolute bottom-0 inset-x-0 flex items-center justify-center gap-6 p-4 bg-gradient-to-t from-black/70 to-transparent z-20">
                {capturedImage ? (
                  <>
                    <button
                      type="button"
                      onClick={retakePhoto}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/20 text-white text-sm hover:bg-white/30 transition-colors"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                      Retake
                    </button>
                    <button
                      type="button"
                      onClick={confirmPhoto}
                      disabled={uploadingAvatar}
                      className="flex items-center gap-1.5 px-6 py-2 rounded-full bg-[var(--primary)] text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {uploadingAvatar ? (
                        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      ) : (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                      )}
                      {uploadingAvatar ? "Uploading..." : "Use Photo"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="h-14 w-14 rounded-full border-4 border-white flex items-center justify-center hover:scale-105 transition-transform"
                  >
                    <div className="h-10 w-10 rounded-full bg-white" />
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    )}
    </motion.div>
  );
}
