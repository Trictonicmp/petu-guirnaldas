import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
  type RefCallback,
} from 'react'
import {
  Button,
  TeachingPopover,
  TeachingPopoverBody,
  TeachingPopoverHeader,
  TeachingPopoverSurface,
  TeachingPopoverTitle,
} from '@fluentui/react-components'
import { christmasText } from '../../config/collectionText'
import { useOnboardingStore } from '../../store/onboardingStore'

export type OnboardingStep = 'intro' | 'add' | 'design' | 'colors' | 'text' | 'photo' | 'finish' | 'actions' | 'progress' | 'order'

type OnboardingContextValue = {
  step: OnboardingStep | null
  setStep: (step: OnboardingStep | null) => void
  complete: () => void
  dismiss: () => void
  restart: () => void
  targetRef: (step: OnboardingStep) => RefCallback<HTMLElement>
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null)

const text = christmasText.tutorial
const nextStep: Partial<Record<OnboardingStep, OnboardingStep>> = {
  colors: 'text',
  text: 'photo',
  photo: 'finish',
  actions: 'progress',
  progress: 'order',
}

export function OnboardingProvider({ children }: PropsWithChildren) {
  const hasCompleted = useOnboardingStore((state) => state.hasCompleted)
  const setHasCompleted = useOnboardingStore((state) => state.setHasCompleted)
  const [step, setStep] = useState<OnboardingStep | null>(null)
  const [popoverDismissed, setPopoverDismissed] = useState(false)
  const [targets, setTargets] = useState<Partial<Record<OnboardingStep, HTMLElement | null>>>({})
  const popoverSurfaceRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!hasCompleted) setStep('intro')
  }, [hasCompleted])

  const complete = useCallback(() => {
    setStep(null)
    setPopoverDismissed(false)
    setHasCompleted(true)
  }, [setHasCompleted])

  const dismiss = useCallback(() => {
    setPopoverDismissed(true)
  }, [])

  const advanceTo = useCallback((nextStep: OnboardingStep | null) => {
    setStep(nextStep)
    setPopoverDismissed(false)
  }, [])

  const restart = useCallback(() => {
    setHasCompleted(false)
    advanceTo('intro')
  }, [advanceTo, setHasCompleted])

  const registerTarget = useCallback((targetStep: OnboardingStep, element: HTMLElement | null) => {
    setTargets((current) => current[targetStep] === element
      ? current
      : { ...current, [targetStep]: element })
  }, [])

  const targetRef = useCallback((targetStep: OnboardingStep): RefCallback<HTMLElement> => (
    (element) => registerTarget(targetStep, element)
  ), [registerTarget])

  const value = useMemo(() => ({
    step,
    setStep: advanceTo,
    complete,
    dismiss,
    restart,
    targetRef,
  }), [step, advanceTo, complete, dismiss, restart, targetRef])

  const target = step ? targets[step] : null
  const positionAbove = step === 'design' || step === 'colors' || step === 'text' || step === 'photo' || step === 'actions'

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {step && target && !popoverDismissed && (
        <TeachingPopover
          open
          trapFocus={false}
          unstable_disableAutoFocus
          withArrow
          positioning={{
            target,
            position: positionAbove ? 'above' : 'below',
            align: 'start',
            offset: 10,
            fallbackPositions: positionAbove ? ['below', 'above-start'] : ['above', 'above-start'],
          }}
          onOpenChange={(event, data) => {
            if (!data.open && step && event.target instanceof Node && popoverSurfaceRef.current?.contains(event.target)) {
              if (step === 'intro') advanceTo('add')
              else dismiss()
            }
          }}
        >
          <TeachingPopoverSurface className="onboarding-surface" ref={popoverSurfaceRef}>
            <TeachingPopoverHeader dismissButton={{ 'aria-label': text.close, title: text.close }}>
              {text.heading}
            </TeachingPopoverHeader>
            <TeachingPopoverBody>
              <TeachingPopoverTitle>{text.steps[step].title}</TeachingPopoverTitle>
              <p>{text.steps[step].description}</p>
              <div className="onboarding-actions">
                {step === 'intro' && (
                  <Button
                    appearance="primary"
                    onClick={() => advanceTo('add')}
                  >
                    {text.start}
                  </Button>
                )}
                {nextStep[step] && (
                  <Button appearance="primary" onClick={() => advanceTo(nextStep[step] ?? null)}>
                    {text.continue}
                  </Button>
                )}
                {step === 'order' && (
                  <Button appearance="primary" onClick={complete}>
                    {text.understood}
                  </Button>
                )}
                <Button appearance="secondary" onClick={complete}>
                  {text.skip}
                </Button>
              </div>
            </TeachingPopoverBody>
          </TeachingPopoverSurface>
        </TeachingPopover>
      )}
    </OnboardingContext.Provider>
  )
}

export function useOnboarding() {
  const context = useContext(OnboardingContext)
  if (!context) throw new Error('useOnboarding debe usarse dentro de OnboardingProvider.')
  return context
}

export function useOnboardingTarget(step: OnboardingStep) {
  const { targetRef } = useOnboarding()
  return useCallback(targetRef(step), [targetRef, step])
}
