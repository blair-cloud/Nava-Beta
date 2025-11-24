import React, { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bot, X, Send, Sparkles, Clock, MapPin } from "lucide-react";
import { useNavaCleo } from "@/hooks/useNavaCleo";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useProactiveNotifications } from "@/hooks/useProactiveNotifications";
import navaCleoIcon from "@/assets/nava-cleo-icon.png";

export const NavaCleoChat: React.FC = () => {
  const { messages, isLoading, isOpen, sendMessage, toggleChat, closeChat } =
    useNavaCleo();
  const { notification, dismissNotification } = useProactiveNotifications();
  const [inputValue, setInputValue] = useState("");
  const [showParticles, setShowParticles] = useState(true);
  const [isSmallScreen, setIsSmallScreen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const orbRef = useRef<HTMLButtonElement | null>(null);
  const [orbPos, setOrbPos] = useState<{ x: number; y: number } | null>(null);
  const dragState = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const pressTimer = useRef<number | null>(null);
  const DRAG_THRESHOLD = 6; // pixels

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const check = () => setIsSmallScreen(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const handleSend = () => {
    if (inputValue.trim()) {
      sendMessage(inputValue);
      setInputValue("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  useEffect(() => {
    // initialize orb position to bottom-right if not already set
    if (!orbPos) {
      const iw = window.innerWidth;
      const ih = window.innerHeight;
      const defaultOffsetX = Math.max(32, Math.min(64, iw * 0.04));
      const defaultOffsetY = Math.max(32, Math.min(64, ih * 0.04));
      const orbSize = 64; // approx w-16 h-16
      setOrbPos({
        x: iw - defaultOffsetX - orbSize / 2,
        y: ih - defaultOffsetY - orbSize / 2,
      });
    }
    const handleResize = () => {
      // keep orb within bounds on resize
      setOrbPos((p) => {
        if (!p) return null;
        const iw = window.innerWidth;
        const ih = window.innerHeight;
        const min = 32;
        const maxX = iw - 32;
        const maxY = ih - 32;
        return {
          x: Math.max(min, Math.min(maxX, p.x)),
          y: Math.max(min, Math.min(maxY, p.y)),
        };
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [orbPos]);

  const startDrag = (e: React.PointerEvent) => {
    if (!orbPos) return;
    // initialize state but do not start dragging until threshold or long-press
    const target = e.currentTarget as Element;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {}

    dragState.current = {
      dragging: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: orbPos.x,
      origY: orbPos.y,
    };

    // start a short timer so long-press will start drag (helps touch devices)
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => {
      if (dragState.current) dragState.current.dragging = true;
    }, 200);

    // attach global listeners to monitor movement and pointer release
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endDrag);

    // prevent accidental click toggles while potential dragging
    e.stopPropagation();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragState.current) return;

    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    const distSq = dx * dx + dy * dy;

    // if not yet dragging, start if moved beyond threshold
    if (!dragState.current.dragging) {
      if (Math.sqrt(distSq) >= DRAG_THRESHOLD) {
        dragState.current.dragging = true;
        if (pressTimer.current) {
          window.clearTimeout(pressTimer.current);
          pressTimer.current = null;
        }
      } else {
        return; // ignore small moves
      }
    }

    // update position while dragging
    const newX = dragState.current.origX + dx;
    const newY = dragState.current.origY + dy;
    const min = 32;
    const maxX = window.innerWidth - 32;
    const maxY = window.innerHeight - 32;
    setOrbPos({
      x: Math.max(min, Math.min(maxX, newX)),
      y: Math.max(min, Math.min(maxY, newY)),
    });
  };

  const endDrag = (e?: PointerEvent) => {
    // stop any pending long-press timer
    if (pressTimer.current) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }

    const wasDragging = !!(dragState.current && dragState.current.dragging);

    if (dragState.current) {
      dragState.current.dragging = false;
    }

    // release pointer capture if possible
    try {
      if (orbRef.current && e && (e as any).pointerId != null) {
        orbRef.current.releasePointerCapture((e as any).pointerId);
      }
    } catch {}

    // remove global listeners
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", endDrag);

    // small delay to avoid click toggling when a drag just ended
    if (wasDragging) {
      // keep dragging flag briefly to let onClick check it
      if (dragState.current) dragState.current.dragging = false;
    }
  };

  const quickActions = [
    "Where can I study now?",
    "What's my next class?",
    "Book a quiet room",
    "Show available spaces",
  ];

  return (
    // hide the entire Nava Cleo UI on very small screens (mobile)
    isSmallScreen ? null : (
      <>
        {/* Proactive Notification */}
        <AnimatePresence>
          {notification && !isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.8 }}
              className="fixed bottom-28 right-6 z-50 w-80"
            >
              <Card className="p-4 bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/30 backdrop-blur-sm shadow-2xl nava-glow">
                <div className="flex items-start gap-3">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                    className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center flex-shrink-0"
                  >
                    <Sparkles className="w-5 h-5 text-primary-foreground" />
                  </motion.div>
                  <div className="flex-1">
                    <p className="font-semibold text-sm mb-1 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      {notification.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {notification.message}
                    </p>
                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        onClick={() => {
                          sendMessage(notification.action);
                          dismissNotification();
                        }}
                        className="h-7 text-xs"
                      >
                        {notification.actionLabel}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={dismissNotification}
                        className="h-7 text-xs"
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Futuristic Floating Orb */}
        <AnimatePresence>
          {!isOpen && (
            <motion.div
              initial={{ scale: 0, rotate: -180, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0, rotate: 180, opacity: 0 }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.96 }}
              style={
                orbPos
                  ? {
                      position: "fixed",
                      left: orbPos.x,
                      top: orbPos.y,
                      transform: "translate(-50%, -50%)",
                    }
                  : { position: "fixed", right: 20, bottom: 20 }
              }
              className="z-50"
            >
              {/* Holographic Glow Rings */}
              <motion.div
                animate={{
                  scale: [1, 1.3, 1],
                  opacity: [0.5, 0.2, 0.5],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="absolute inset-0 rounded-full bg-gradient-to-r from-primary to-primary-light blur-xl"
                style={{ transform: "scale(1.5)" }}
              />

              {/* Outer Ring */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full border-2 border-primary/30"
                style={{ transform: "scale(1.3)" }}
              />

              {/* Main Orb */}
              <motion.button
                ref={orbRef}
                onPointerDown={(e) => {
                  startDrag(e);
                  // attach global listeners to track move/end
                  window.addEventListener("pointermove", onPointerMove);
                  window.addEventListener("pointerup", endDrag);
                }}
                onClick={(e) => {
                  // only toggle chat when not dragging
                  if (dragState.current && dragState.current.dragging) return;
                  toggleChat();
                }}
                className="relative w-16 h-16 rounded-full bg-gradient-to-br from-primary via-primary-light to-primary-dark shadow-2xl overflow-hidden nava-orb cursor-grab"
                whileHover={{ boxShadow: "0 0 40px rgba(34,197,94,0.25)" }}
                onPointerUp={() => {
                  /* release handled globally */
                }}
              >
                {/* Holographic Shimmer */}
                <motion.div
                  animate={{
                    x: ["-100%", "200%"],
                  }}
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                  style={{ width: "50%" }}
                />

                {/* Particles */}
                {showParticles &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <motion.div
                      key={i}
                      animate={{
                        y: [-20, -60],
                        x: [0, (Math.random() - 0.5) * 40],
                        opacity: [1, 0],
                        scale: [0.5, 1],
                      }}
                      transition={{
                        duration: 2,
                        repeat: Infinity,
                        delay: i * 0.4,
                        ease: "easeOut",
                      }}
                      className="absolute bottom-0 left-1/2 w-1 h-1 bg-primary-foreground rounded-full"
                    />
                  ))}

                <div className="relative z-10 flex items-center justify-center h-full">
                  <motion.img
                    src={navaCleoIcon}
                    alt="Nava Cleo"
                    className="w-10 h-10 object-contain"
                    animate={{
                      rotate: [0, -5, 5, 0],
                    }}
                    transition={{
                      duration: 4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                </div>

                {/* Pulsing Inner Glow */}
                <motion.div
                  animate={{
                    scale: [1, 1.2, 1],
                    opacity: [0.3, 0.6, 0.3],
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="absolute inset-0 bg-gradient-radial from-white/20 to-transparent"
                />
              </motion.button>

              {/* Notification Badge */}
              {notification && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-1 -right-1 w-5 h-5 bg-danger rounded-full flex items-center justify-center shadow-lg"
                >
                  <motion.div
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                    className="w-2 h-2 bg-white rounded-full"
                  />
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Holographic Chat Interface */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", damping: 22, stiffness: 300 }}
              className="z-50"
              style={(() => {
                // place the chat window so its bottom-right anchors near the orb position
                const chatW = 420;
                const chatH = 600;
                const padding = 16;
                if (!orbPos)
                  return {
                    position: "fixed",
                    right: 20,
                    bottom: 20,
                    transformOrigin: "bottom right",
                  };
                const left = Math.min(
                  Math.max(padding, orbPos.x - chatW + 24),
                  window.innerWidth - chatW - padding
                );
                const top = orbPos.y - chatH - 16;
                if (top > padding) {
                  return {
                    position: "fixed",
                    left,
                    top,
                    transformOrigin: "bottom right",
                  };
                }
                // not enough space above, show below the orb
                const belowTop = Math.min(
                  window.innerHeight - chatH - padding,
                  orbPos.y + 24
                );
                return {
                  position: "fixed",
                  left,
                  top: belowTop,
                  transformOrigin: "top right",
                };
              })()}
            >
              <Card className="w-full max-w-[420px] h-[600px] max-h-[90vh] flex flex-col shadow-2xl border-2 border-primary/30 nava-chat-glass backdrop-blur-xl overflow-hidden">
                {/* Futuristic Header */}
                <div className="flex items-center justify-between p-4 border-b border-primary/30 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent relative overflow-hidden">
                  {/* Animated Background Lines */}
                  <div className="absolute inset-0 opacity-20">
                    <motion.div
                      animate={{ x: ["0%", "100%"] }}
                      transition={{
                        duration: 10,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                      className="h-full w-full bg-gradient-to-r from-transparent via-primary to-transparent"
                      style={{ width: "30%" }}
                    />
                  </div>

                  <div className="flex items-center space-x-3 relative z-10">
                    <motion.div
                      className="relative"
                      animate={{ rotate: 360 }}
                      transition={{
                        duration: 20,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                    >
                      <motion.div
                        animate={{
                          scale: [1, 1.3, 1],
                          opacity: [0.3, 0.6, 0.3],
                        }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="absolute inset-0 bg-gradient-to-r from-primary to-primary-light rounded-full blur-md"
                      />
                      <div className="relative w-12 h-12 bg-gradient-to-br from-primary via-primary-light to-primary-dark rounded-full flex items-center justify-center nava-orb-small overflow-visible">
                        <motion.img
                          src={navaCleoIcon}
                          alt="Nava Cleo"
                          className="w-8 h-8 object-contain"
                          animate={{
                            rotate: [-3, 3, -3],
                            scale: [1, 1.05, 1],
                          }}
                          transition={{
                            duration: 3,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                        />
                        {/* Blink effect overlay */}
                        <motion.div
                          className="absolute inset-0 flex items-center justify-center"
                          animate={{
                            opacity: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
                          }}
                          transition={{
                            duration: 5,
                            repeat: Infinity,
                            times: [
                              0, 0.4, 0.45, 0.47, 0.5, 0.52, 0.54, 0.56, 0.6, 1,
                            ],
                          }}
                        >
                          <div className="w-8 h-1 bg-gradient-to-br from-primary via-primary-light to-primary-dark rounded-full" />
                        </motion.div>
                      </div>
                    </motion.div>
                    <div>
                      <h3 className="font-bold text-lg text-foreground flex items-center nava-title">
                        Nava Cleo
                        <motion.div
                          animate={{ rotate: [0, 360] }}
                          transition={{
                            duration: 3,
                            repeat: Infinity,
                            ease: "linear",
                          }}
                        >
                          <Sparkles className="w-4 h-4 ml-2 text-primary" />
                        </motion.div>
                      </h3>
                      <motion.p
                        className="text-xs text-muted-foreground font-medium"
                        animate={{ opacity: [0.5, 1, 0.5] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <span className="inline-block w-2 h-2 bg-success rounded-full mr-1.5"></span>
                        Online • Ready to assist
                      </motion.p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={closeChat}
                    className="hover:bg-danger/20 relative z-10"
                  >
                    <X className="w-5 h-5" />
                  </Button>
                </div>

                {/* Messages */}
                <ScrollArea className="flex-1 p-4 nava-messages-area">
                  {messages.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4"
                    >
                      <motion.div
                        className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl p-5 border border-primary/20 nava-welcome-card backdrop-blur-sm"
                        whileHover={{ scale: 1.02 }}
                        transition={{ type: "spring", stiffness: 400 }}
                      >
                        <div className="flex items-start gap-3 mb-3">
                          <motion.div
                            animate={{ rotate: [0, 360] }}
                            transition={{
                              duration: 4,
                              repeat: Infinity,
                              ease: "linear",
                            }}
                            className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center"
                          >
                            <Sparkles className="w-5 h-5 text-primary-foreground" />
                          </motion.div>
                          <div>
                            <p className="text-sm font-semibold text-foreground mb-2">
                              Welcome to the future of campus intelligence!
                            </p>
                            <p className="text-xs text-muted-foreground">
                              I'm Nava Cleo, your AI-powered campus companion. I
                              can help you:
                            </p>
                          </div>
                        </div>
                        <ul className="text-sm text-muted-foreground space-y-2 ml-4">
                          <motion.li
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.1 }}
                            className="flex items-center gap-2"
                          >
                            <MapPin className="w-4 h-4 text-primary" />
                            Find available study spaces instantly
                          </motion.li>
                          <motion.li
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.2 }}
                            className="flex items-center gap-2"
                          >
                            <Clock className="w-4 h-4 text-primary" />
                            Check your personalized schedule
                          </motion.li>
                          <motion.li
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.3 }}
                            className="flex items-center gap-2"
                          >
                            <Bot className="w-4 h-4 text-primary" />
                            Navigate campus like a pro
                          </motion.li>
                        </ul>
                      </motion.div>

                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground font-semibold flex items-center gap-2">
                          <Sparkles className="w-3 h-3" />
                          Quick Actions:
                        </p>
                        {quickActions.map((action, idx) => (
                          <motion.button
                            key={idx}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.4 + idx * 0.1 }}
                            whileHover={{ scale: 1.02, x: 4 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => sendMessage(action)}
                            className="w-full text-left text-sm px-4 py-3 rounded-lg bg-card/50 backdrop-blur-sm border border-primary/20 hover:border-primary/40 hover:bg-primary/10 transition-all nava-quick-action"
                          >
                            {action}
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  ) : (
                    <div className="space-y-4">
                      <AnimatePresence mode="popLayout">
                        {messages.map((message, idx) => (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 20, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{
                              type: "spring",
                              damping: 25,
                              stiffness: 300,
                            }}
                            className={cn(
                              "flex gap-2",
                              message.role === "user"
                                ? "justify-end"
                                : "justify-start"
                            )}
                          >
                            {message.role === "assistant" && (
                              <motion.div
                                initial={{ scale: 0, rotate: -180 }}
                                animate={{ scale: 1, rotate: 0 }}
                                className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center flex-shrink-0 nava-orb-tiny"
                              >
                                <motion.img
                                  src={navaCleoIcon}
                                  alt="Nava Cleo"
                                  className="w-5 h-5 object-contain"
                                  animate={{
                                    rotate: [-2, 2, -2],
                                  }}
                                  transition={{
                                    duration: 2.5,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                    delay: idx * 0.2,
                                  }}
                                />
                              </motion.div>
                            )}
                            <motion.div
                              whileHover={{ scale: 1.02 }}
                              className={cn(
                                "rounded-xl px-4 py-3 max-w-[85%] backdrop-blur-sm",
                                message.role === "user"
                                  ? "bg-gradient-to-br from-primary to-primary-dark text-primary-foreground nava-user-message shadow-lg"
                                  : "bg-card/80 border border-primary/20 nava-assistant-message"
                              )}
                            >
                              <p className="text-sm whitespace-pre-wrap leading-relaxed">
                                {message.content}
                              </p>
                            </motion.div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      {isLoading && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex gap-2"
                        >
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center flex-shrink-0">
                            <Bot className="w-4 h-4 text-primary-foreground" />
                          </div>
                          <div className="bg-card/80 backdrop-blur-sm border border-primary/20 rounded-xl px-4 py-3">
                            <div className="flex space-x-2">
                              {[0, 1, 2].map((i) => (
                                <motion.div
                                  key={i}
                                  animate={{
                                    y: [0, -8, 0],
                                    scale: [1, 1.2, 1],
                                  }}
                                  transition={{
                                    duration: 0.6,
                                    repeat: Infinity,
                                    delay: i * 0.15,
                                  }}
                                  className="w-2 h-2 bg-primary rounded-full"
                                />
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </ScrollArea>

                {/* Futuristic Input */}
                <div className="p-4 border-t border-primary/30 bg-gradient-to-r from-primary/5 to-transparent backdrop-blur-sm">
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Input
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Ask me anything about campus..."
                        disabled={isLoading}
                        className="nava-input border-primary/30 bg-card/50 backdrop-blur-sm pr-12 focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                      <motion.div
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                      >
                        <Sparkles className="w-4 h-4 text-primary" />
                      </motion.div>
                    </div>
                    <motion.div
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Button
                        onClick={handleSend}
                        disabled={isLoading || !inputValue.trim()}
                        size="icon"
                        className="nava-send-button bg-gradient-to-br from-primary to-primary-dark"
                      >
                        <Send className="w-4 h-4" />
                      </Button>
                    </motion.div>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    )
  );
};
