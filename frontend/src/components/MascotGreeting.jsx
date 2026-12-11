import { motion, useReducedMotion } from "motion/react";
import mascotImage from "../assets/images/mascota.png";

export default function MascotGreeting({ name }) {
    const shouldReduceMotion = useReducedMotion();

    return (
        <div className="flex flex-col items-center md:justify-center">
            <div className="relative mx-auto w-fit max-w-48">
                <span
                    aria-hidden="true"
                    className="absolute -left-2 top-1/2 size-8 -translate-y-1/2 rounded-full bg-white shadow-sm"
                />
                <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-2 size-8 rounded-full bg-white shadow-sm"
                />
                <motion.p
                    initial={
                        shouldReduceMotion
                            ? { opacity: 0 }
                            : { opacity: 0, y: 6 }
                    }
                    animate={
                        shouldReduceMotion
                            ? { opacity: 1 }
                            : { opacity: 1, y: 0 }
                    }
                    transition={{
                        opacity: { duration: shouldReduceMotion ? 0.01 : 0.32 },
                        y: {
                            duration: shouldReduceMotion ? 0 : 0.32,
                            delay: 0.12,
                            ease: [0.22, 1, 0.36, 1],
                        },
                    }}
                    className="relative wrap-break-word rounded-3xl bg-white px-5 py-3 text-center text-sm font-semibold leading-5 text-slate-900 shadow-sm"
                >
                    ¡Hola, {name}! ¿Empezamos?
                </motion.p>
            </div>
            <div
                aria-hidden="true"
                className="flex h-5 flex-col items-center justify-center gap-0.5"
            >
                <span className="size-2 rounded-full bg-white" />
                <span className="size-1.5 rounded-full bg-white" />
            </div>
            <motion.img
                src={mascotImage}
                alt=""
                aria-hidden="true"
                className="size-20 shrink-0 object-contain sm:size-24 md:size-32"
                initial={{ opacity: 0 }}
                animate={
                    shouldReduceMotion
                        ? { opacity: 1 }
                        : { opacity: 1, y: [0, -4, 0] }
                }
                transition={
                    shouldReduceMotion
                        ? { opacity: { duration: 0.2 } }
                        : {
                              opacity: { duration: 0.3, delay: 0.15 },
                              y: {
                                  duration: 3.2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.15,
                              },
                          }
                }
            />
        </div>
    );
}
