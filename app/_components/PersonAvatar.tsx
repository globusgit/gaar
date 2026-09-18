"use client";

/**
 * Resolves a stored photo filename (or an already-uploaded "default-avatar.jpg"
 * placeholder) into a URL the browser can load, falling back to the app's
 * default avatar image. This mirrors the pattern already used on the
 * Employees list/detail pages.
 */
export function getPersonPhotoUrl(photo?: string | null): string {
  if (photo && photo !== "default-avatar.jpg") {
    return `/api/files/employees/${photo}`;
  }
  return "/default-avatar.jpg";
}

const SIZE_CLASSES: Record<"xs" | "sm" | "md" | "lg", string> = {
  xs: "w-5 h-5",
  sm: "w-6 h-6",
  md: "w-8 h-8",
  lg: "w-10 h-10",
};

interface PersonAvatarProps {
  name?: string | null;
  photo?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

/** A round avatar image for a person: their uploaded photo, or the default avatar. */
export function PersonAvatar({
  name,
  photo,
  size = "sm",
  className = "",
}: PersonAvatarProps) {
  return (
    <img
      src={getPersonPhotoUrl(photo)}
      onError={(e) => {
        e.currentTarget.src = "/default-avatar.jpg";
      }}
      alt={name || "User"}
      title={name || undefined}
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-full border object-cover ${className}`}
    />
  );
}

interface PersonNameProps extends PersonAvatarProps {
  fallback?: string;
  nameClassName?: string;
  /**
   * Set to false to hide the avatar entirely, e.g. when the name isn't
   * actually a person (a Client name in a "Payment To" field). Defaults to
   * true so existing callers are unaffected.
   */
  showAvatar?: boolean;
}

/** Avatar + name, side by side. Renders just the fallback text if there's no name. */
export function PersonName({
  name,
  photo,
  size = "sm",
  className = "",
  nameClassName = "",
  fallback = "-",
  showAvatar = true,
}: PersonNameProps) {
  if (!name) {
    return <span className={nameClassName}>{fallback}</span>;
  }

  if (!showAvatar) {
    return <span className={`truncate ${nameClassName}`}>{name}</span>;
  }

  return (
    <div className={`flex min-w-0 items-center gap-2 ${className}`}>
      <PersonAvatar name={name} photo={photo} size={size} />
      <span className={`truncate ${nameClassName}`}>{name}</span>
    </div>
  );
}

export default PersonAvatar;
