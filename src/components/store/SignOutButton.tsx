"use client";

import { LogOut } from "lucide-react";
import { useWorkspace } from "./Workspace";

export default function SignOutButton({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const { user, signingOut, signOut } = useWorkspace();
  if (!user) return null;
  return (
    <button
      className="store-sign-out"
      type="button"
      disabled={disabled || signingOut}
      onClick={() => void signOut()}
    >
      <LogOut size={16} aria-hidden="true" />
      {signingOut ? "Cerrando sesión…" : "Cerrar sesión"}
    </button>
  );
}
