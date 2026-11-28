import { useState } from "react";

export default function ProfileAvatar({ handle }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="avatar">
      {failed ? (
        <span role="img" aria-label={`${handle}'s avatar`}>{handle.slice(0, 2).toUpperCase()}</span>
      ) : (
        <img
          src={`https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(handle)}`}
          alt={`${handle}'s pixel-art profile picture`}
          onError={() => setFailed(true)}
          width="32"
          height="32"
          referrerPolicy="no-referrer"
        />
      )}
    </span>
  );
}
