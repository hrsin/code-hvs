import { useState } from 'react';
import { experience } from '@core/city/content';
import { useSceneFrame } from './scene';

/** In words, the role that stands in front in the film: the picture of it cannot be read by everyone, nor from everywhere. */
export function RoleNow() {
  const [at, setAt] = useState(0);
  useSceneFrame((f) => setAt(f.role ?? 0));
  const role = experience[at];
  if (!role) return null;
  return (
    <p className="role-now">
      <b>{role.title}</b>
      <span>
        {role.org}, {role.when}
      </span>
    </p>
  );
}
