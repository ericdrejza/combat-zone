import { animate, useMotionValue, type MotionValue } from 'motion/react';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useSelector } from 'react-redux';

import type { RootState } from '@store/store';
import { useMotionPreference } from '@ui/motion_preferences/MotionPreferenceProvider';

type EngagementPreviewPulse = {
  action: 'engage' | 'disengage' | null;
  scale: MotionValue<number>;
};

const EngagementPulseContext = createContext<EngagementPreviewPulse | undefined>(undefined);

/** The toolbar and floating badge read the same frame, even when either remounts. */
export function EngagementPreviewPulseProvider({ children }: { children: ReactNode }) {
  const preview = useSelector((state: RootState) => state.interaction.dragActionPreview);
  const action = preview === 'engage' || preview === 'disengage' ? preview : null;
  const { animationsDisabled } = useMotionPreference();
  const scale = useMotionValue(1);

  useEffect(() => {
    if (!action || animationsDisabled) return;
    const pulse = animate(scale, [1, 1.25, 1], {
      duration: 1,
      ease: 'easeInOut',
      repeat: Infinity
    });
    return () => {
      pulse.stop();
      scale.set(1);
    };
  }, [action, animationsDisabled, scale]);

  const pulse = useMemo(() => ({ action, scale }), [action, scale]);
  return <EngagementPulseContext.Provider value={pulse}>{children}</EngagementPulseContext.Provider>;
}

export function useEngagementPreviewPulse() {
  return useContext(EngagementPulseContext);
}
