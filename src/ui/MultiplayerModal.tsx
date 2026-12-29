// ============================================================================
// Firestore Online Multiplayer Modal & Collapsible In-Game MP Chat Drawer
// Create Room, Join by Code, Public Browser, Nation Claim & Ready Lobby
// ============================================================================

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Globe,
  Loader2,
  LogOut,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { START_BOOKMARKS } from '../shared/constants';
import type { StartDateId } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import { FlagShield } from './CuteIcons';

export const MultiplayerModal: React.FC = () => {
  const open = useGameStore((s) => s.multiplayerModalOpen);
  const close = useGameStore((s) => s.closeMultiplayerModal);
  const cloudUser = useGameStore((s) => s.cloudUser);
  const snapshot = useGameStore((s) => s.snapshot);
  const activeBookmark = useGameStore((s) => s.activeBookmark);

  const mpRoom = useGameStore((s) => s.mpRoom);
  const mpChat = useGameStore((s) => s.mpChat);
  const mpOpenRooms = useGameStore((s) => s.mpOpenRooms);
  const mpBusy = useGameStore((s) => s.mpBusy);
  const mpError = useGameStore((s) => s.mpError);
  const clearMultiplayerError = useGameStore((s) => s.clearMultiplayerError);
  const refreshMultiplayerRooms = useGameStore((s) => s.refreshMultiplayerRooms);
  const createMultiplayerRoom = useGameStore((s) => s.createMultiplayerRoom);
  const joinMultiplayerRoom = useGameStore((s) => s.joinMultiplayerRoom);
  const leaveMultiplayerRoom = useGameStore((s) => s.leaveMultiplayerRoom);
  const setMultiplayerCountry = useGameStore((s) => s.setMultiplayerCountry);
  const setMultiplayerReady = useGameStore((s) => s.setMultiplayerReady);
  const startMultiplayerMatch = useGameStore((s) => s.startMultiplayerMatch);
  const sendMultiplayerChat = useGameStore((s) => s.sendMultiplayerChat);

  const [roomName, setRoomName] = useState('Royal Tabletop');
  const [bookmarkId, setBookmarkId] = useState<StartDateId>(activeBookmark);
  const [isPublic, setIsPublic] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (open && !mpRoom && cloudUser) {
      void refreshMultiplayerRooms();
    }
  }, [open, mpRoom, cloudUser, refreshMultiplayerRooms]);

  if (!open) return null;

  const countriesList = snapshot
    ? Object.values(snapshot.countries).sort(
        (a, b) => b.totalPopulation - a.totalPopulation
      )
    : [];

  const myPlayer = mpRoom && cloudUser ? mpRoom.players[cloudUser.uid] ?? null : null;
  const isHost = Boolean(mpRoom && cloudUser && mpRoom.hostUid === cloudUser.uid);
  const playersList = mpRoom ? Object.values(mpRoom.players) : [];
  const takenCountries = new Set(
    playersList
      .filter((p) => p.uid !== cloudUser?.uid && p.countryId)
      .map((p) => p.countryId as string)
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createMultiplayerRoom({
      name: roomName.trim() || 'Royal Tabletop',
      bookmarkId,
      isPublic,
    });
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    await joinMultiplayerRoom(cleaned);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    await sendMultiplayerChat(text);
  };

  const handleCopyCode = () => {
    if (!mpRoom) return;
    navigator.clipboard?.writeText(mpRoom.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#2e1e12]/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="parchment-panel animate-cozy-pop flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div className="ribbon-header flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-[#3d2410]" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight text-[#3d2410]">
                Online Multiplayer Rooms
              </h2>
              <div className="text-[10px] font-bold text-[#5a391a]">
                Real-time Firestore Sync · Play Together Across All 7 Eras
              </div>
            </div>
          </div>
          <button
            onClick={close}
            className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 hover:bg-[#f7cf6d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {mpError && (
            <div className="flex items-start justify-between gap-2 rounded-xl border-2 border-[#cc4b41] bg-[#fdebe8] px-3 py-2 font-bold text-[#9c3228]">
              <span className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{mpError}</span>
              </span>
              <button
                onClick={clearMultiplayerError}
                className="rounded border border-[#cc4b41] bg-white p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {!mpRoom ? (
            /* ============================================================ */
            /* ROOM BROWSER + CREATE + JOIN BY CODE                         */
            /* ============================================================ */
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Create Room */}
              <form onSubmit={handleCreate} className="parchment-card space-y-2.5 p-3.5">
                <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
                  <Plus className="h-4 w-4 text-[#4f9e66]" />
                  Host New Room
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#5e4430]">
                    Room Name
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="Royal Tabletop"
                    className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2.5 py-1.5 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#5e4430]">
                    Start Era Bookmark
                  </label>
                  <select
                    value={bookmarkId}
                    onChange={(e) => setBookmarkId(e.target.value as StartDateId)}
                    className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2.5 py-1.5 text-xs font-bold text-[#4a3525]"
                  >
                    {START_BOOKMARKS.map((bm) => (
                      <option key={bm.id} value={bm.id}>
                        {bm.year} — {bm.title}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[11px] font-bold text-[#5e4430]">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="accent-[#4f9e66]"
                  />
                  List in Public Room Browser
                </label>
                <button
                  type="submit"
                  disabled={mpBusy}
                  className="storybook-btn storybook-btn-gold w-full py-2 text-xs"
                >
                  {mpBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Crown className="h-3.5 w-3.5" />
                  )}
                  Create Multiplayer Room
                </button>
              </form>

              {/* Join by Code + Public Browser */}
              <div className="space-y-3">
                <form onSubmit={handleJoin} className="parchment-card space-y-2 p-3.5">
                  <div className="font-display text-sm font-bold text-[#4a3525]">
                    Join by Room Code
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={10}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="e.g. CROWN7"
                      className="flex-1 rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2.5 py-1.5 font-display text-xs font-bold uppercase tracking-widest text-[#4a3525] outline-none focus:border-[#4a3525]"
                    />
                    <button
                      type="submit"
                      disabled={mpBusy || !joinCode.trim()}
                      className="storybook-btn storybook-btn-emerald px-3.5 py-1.5 text-xs"
                    >
                      Join
                    </button>
                  </div>
                </form>

                <div className="parchment-card space-y-2 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#4a3525]">
                      <Users className="h-4 w-4 text-[#2c668a]" />
                      Public Rooms ({mpOpenRooms.length})
                    </span>
                    <button
                      type="button"
                      disabled={mpBusy}
                      onClick={() => void refreshMultiplayerRooms()}
                      className="rounded-lg border border-[#cbb28b] bg-[#fffdf5] p-1 hover:border-[#4a3525]"
                      title="Refresh Rooms"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${mpBusy ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                  {mpOpenRooms.length === 0 ? (
                    <div className="py-4 text-center text-[11px] font-semibold text-[#755841]">
                      No open public rooms right now. Host one on the left!
                    </div>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                      {mpOpenRooms.map((rm) => (
                        <div
                          key={rm.code}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#e3cfa6] bg-[#fffdf5] px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-[#4a3525]">
                              {rm.name}
                            </div>
                            <div className="text-[10px] font-semibold text-[#755841]">
                              {rm.bookmarkId} · Host: {rm.hostName} ·{' '}
                              {Object.keys(rm.players).length} players
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={mpBusy}
                            onClick={() => void joinMultiplayerRoom(rm.code)}
                            className="storybook-btn storybook-btn-gold shrink-0 px-2.5 py-1 text-[11px]"
                          >
                            Join
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* ============================================================ */
            /* ACTIVE ROOM LOBBY: CODE, NATION CLAIM, READY & CHAT          */
            /* ============================================================ */
            <div className="space-y-3">
              {/* Room Info Strip */}
              <div className="parchment-card flex flex-wrap items-center justify-between gap-2 bg-[#fff8e7] p-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-bold text-[#4a3525]">
                      {mpRoom.name}
                    </span>
                    <span className="rounded-lg border border-[#4a3525] bg-[#fce3a4] px-2 py-0.5 font-display text-xs font-extrabold tracking-wider text-[#3d2410]">
                      {mpRoom.code}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="rounded-lg border border-[#cbb28b] bg-white p-1 hover:border-[#4a3525]"
                      title="Copy Room Code"
                    >
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-[#3c8753]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="text-[11px] font-semibold text-[#755841]">
                    Start Year {mpRoom.bookmarkId} · Status:{' '}
                    <strong className="uppercase">{mpRoom.status}</strong> ·{' '}
                    {playersList.length} Player{playersList.length === 1 ? '' : 's'}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={mpBusy}
                  onClick={() => void leaveMultiplayerRoom()}
                  className="storybook-btn storybook-btn-coral px-3 py-1.5 text-[11px]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Leave Room
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Players Roster + Nation Claim */}
                <div className="parchment-card space-y-2.5 p-3">
                  <div className="font-display text-xs font-bold text-[#4a3525]">
                    Sovereigns in Room
                  </div>
                  <div className="space-y-1.5">
                    {playersList.map((p) => {
                      const claimed = p.countryId ? snapshot?.countries[p.countryId] : null;
                      return (
                        <div
                          key={p.uid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#e3cfa6] bg-[#fffdf5] px-2.5 py-1.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {claimed && <FlagShield flag={claimed.flag} flagSpec={claimed.flagSpec} iso2={claimed.iso2} size={20} />}
                            <div className="min-w-0">
                              <div className="truncate font-bold text-[#4a3525]">
                                {p.displayName}
                                {p.isHost && ' 👑'}
                              </div>
                              <div className="text-[10px] font-semibold text-[#755841]">
                                {claimed ? claimed.name : p.countryId ?? 'Picking nation...'}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                              p.ready
                                ? 'bg-[#eaf8ee] text-[#28633a]'
                                : 'bg-[#f4e4c1] text-[#755841]'
                            }`}
                          >
                            {p.ready ? 'Ready' : 'Waiting'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Claim Nation & Toggle Ready */}
                  {myPlayer && mpRoom.status === 'lobby' && (
                    <div className="space-y-2 border-t border-[#e3cfa6] pt-2">
                      <label className="block text-[10px] font-extrabold uppercase text-[#755841]">
                        Claim Your Nation
                      </label>
                      <select
                        value={myPlayer.countryId ?? ''}
                        onChange={(e) =>
                          void setMultiplayerCountry(e.target.value || null)
                        }
                        className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2 py-1.5 text-xs font-bold text-[#4a3525]"
                      >
                        <option value="">-- Select a Realm --</option>
                        {countriesList.map((c) => (
                          <option
                            key={c.id}
                            value={c.id}
                            disabled={takenCountries.has(c.id)}
                          >
                            {c.name} {takenCountries.has(c.id) ? '(Taken)' : ''}
                          </option>
                        ))}
                      </select>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={mpBusy || !myPlayer.countryId}
                          onClick={() => void setMultiplayerReady(!myPlayer.ready)}
                          className={`storybook-btn flex-1 py-1.5 text-xs ${
                            myPlayer.ready ? 'storybook-btn-emerald' : ''
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {myPlayer.ready ? 'Ready!' : 'Mark Ready'}
                        </button>
                        {isHost && (
                          <button
                            type="button"
                            disabled={mpBusy}
                            onClick={() => void startMultiplayerMatch()}
                            className="storybook-btn storybook-btn-gold flex-1 py-1.5 text-xs"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            Start Match
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Room Chat */}
                <div className="parchment-card flex h-64 flex-col overflow-hidden p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 font-display text-xs font-bold text-[#4a3525]">
                    <MessageCircle className="h-3.5 w-3.5 text-[#2c668a]" />
                    Tabletop Chat
                  </div>
                  <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
                    {mpChat.length === 0 ? (
                      <div className="py-6 text-center text-[11px] font-semibold text-[#755841]">
                        Say hello to your fellow sovereigns!
                      </div>
                    ) : (
                      mpChat.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-lg border border-[#e3cfa6] bg-[#fffdf5] px-2 py-1 text-[11px]"
                        >
                          <span className="font-extrabold text-[#4a3525]">
                            {m.senderName}:{' '}
                          </span>
                          <span className="font-semibold text-[#5e4430]">{m.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendChat} className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] px-2.5 py-1 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim()}
                      className="storybook-btn storybook-btn-gold px-2.5 py-1"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// Collapsible In-Game Multiplayer Chat Floating Drawer
// ----------------------------------------------------------------------------
export const MultiplayerChatWidget: React.FC = () => {
  const mpRoom = useGameStore((s) => s.mpRoom);
  const mpChat = useGameStore((s) => s.mpChat);
  const sendMultiplayerChat = useGameStore((s) => s.sendMultiplayerChat);
  const openMultiplayerModal = useGameStore((s) => s.openMultiplayerModal);

  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState('');

  if (!mpRoom || mpRoom.status !== 'playing') return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    setText('');
    await sendMultiplayerChat(cleaned);
  };

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="pointer-events-auto storybook-btn storybook-btn-emerald fixed right-[268px] bottom-24 z-20 px-3 py-1.5 text-xs"
      >
        <MessageCircle className="h-4 w-4" />
        Room {mpRoom.code} ({mpChat.length})
      </button>
    );
  }

  return (
    <div className="pointer-events-auto parchment-panel animate-cozy-pop fixed right-[268px] bottom-24 z-30 flex h-64 w-72 flex-col overflow-hidden text-xs">
      <div className="ribbon-header flex items-center justify-between px-3 py-1.5">
        <button
          type="button"
          onClick={openMultiplayerModal}
          className="flex items-center gap-1.5 font-display text-xs font-bold text-[#3d2410] hover:underline"
        >
          <Globe className="h-3.5 w-3.5" />
          MP Room {mpRoom.code}
        </button>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="rounded border border-[#4a3525] bg-[#fff8e7] p-0.5"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {mpChat.map((m) => (
          <div key={m.id} className="rounded-lg bg-[#fffdf5] px-2 py-1 text-[11px]">
            <span className="font-extrabold text-[#4a3525]">{m.senderName}: </span>
            <span className="font-semibold text-[#5e4430]">{m.text}</span>
          </div>
        ))}
      </div>
      <form onSubmit={handleSend} className="flex gap-1 border-t border-[#cbb28b] p-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message room..."
          className="flex-1 rounded-lg border-2 border-[#cbb28b] bg-[#fffdf7] px-2 py-1 text-[11px] font-semibold outline-none focus:border-[#4a3525]"
        />
        <button type="submit" className="storybook-btn storybook-btn-gold px-2 py-1">
          <Send className="h-3 w-3" />
        </button>
      </form>
    </div>
  );
};
