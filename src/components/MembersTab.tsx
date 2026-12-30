import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eye, Link2, Loader2, RefreshCw, UserMinus, UserPlus } from 'lucide-react';
import { parseFirestoreErrorMessage } from '../lib/firebase';
import { getTranslations } from '../lib/i18n';
import {
  generateMemberCode,
  getInviteShareUrl,
  rotateInviteCodeAtomic,
  updateMemberAdmin,
  updateMyMemberProfile,
} from '../lib/messService';
import { Language, MemberRole, MessDoc, MessMember } from '../types';
import { MemberAvatar } from './MemberAvatar';

interface MembersTabProps {
  mess: MessDoc;
  members: MessMember[];
  currentUserUid: string;
  isAdmin: boolean;
  lang: Language;
  onViewMemberProfile: (uid: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export const MembersTab: React.FC<MembersTabProps> = ({
  mess,
  members,
  currentUserUid,
  isAdmin,
  lang,
  onViewMemberProfile,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isBn = lang === 'bn';

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const me = members.find((m) => m.uid === currentUserUid);
  const [myRoom, setMyRoom] = useState(me?.roomLabel || '');
  const [savingRoom, setSavingRoom] = useState(false);

  useEffect(() => {
    setMyRoom(me?.roomLabel || '');
  }, [me?.roomLabel]);

  const activeMembers = useMemo(() => {
    const rank: Record<MemberRole, number> = { admin: 0, manager: 1, member: 2 };
    return members
      .filter((m) => m.status === 'active')
      .sort((a, b) =>
        rank[a.role] === rank[b.role]
          ? a.displayName.localeCompare(b.displayName)
          : rank[a.role] - rank[b.role],
      );
  }, [members]);
  const removedMembers = useMemo(() => members.filter((m) => m.status === 'removed'), [members]);
  const adminOrManagerCount = activeMembers.filter(
    (m) => m.role === 'admin' || m.role === 'manager',
  ).length;

  const shareUrl = getInviteShareUrl(mess.inviteCode);

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'code') {
        setCopiedCode(true);
        onToast(t.codeCopied);
        setTimeout(() => setCopiedCode(false), 2000);
      } else {
        setCopiedLink(true);
        onToast(t.inviteCopied);
        setTimeout(() => setCopiedLink(false), 2000);
      }
    } catch {
      onToast(isBn ? 'কপি করা যায়নি। নিজে সিলেক্ট করে কপি করুন।' : 'Could not copy automatically. Please copy manually.', 'error');
    }
  };

  const handleRotateCode = async () => {
    setRotating(true);
    try {
      await rotateInviteCodeAtomic({
        messId: mess.id,
        messName: mess.name,
        oldCode: mess.inviteCode,
        adminUid: currentUserUid,
      });
      setConfirmRotate(false);
      onToast(isBn ? 'নতুন ইনভাইট কোড তৈরি হয়েছে।' : 'New invite code generated.');
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setRotating(false);
    }
  };

  const handleRoleChange = async (member: MessMember, nextRole: MemberRole) => {
    if (
      (member.role === 'admin' || member.role === 'manager') &&
      nextRole === 'member' &&
      adminOrManagerCount <= 1
    ) {
      onToast(t.cannotDemoteLastAdmin, 'error');
      return;
    }
    setBusyUid(member.uid);
    try {
      await updateMemberAdmin(mess.id, member.uid, { role: nextRole });
      onToast(t.savedSuccess);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const handleStatusChange = async (member: MessMember, nextStatus: 'active' | 'removed') => {
    if (
      nextStatus === 'removed' &&
      (member.role === 'admin' || member.role === 'manager') &&
      adminOrManagerCount <= 1
    ) {
      onToast(t.cannotDemoteLastAdmin, 'error');
      return;
    }
    setBusyUid(member.uid);
    try {
      await updateMemberAdmin(mess.id, member.uid, { status: nextStatus });
      onToast(nextStatus === 'removed' ? (isBn ? 'সদস্য সরানো হয়েছে' : 'Member removed') : (isBn ? 'সদস্য ফিরিয়ে আনা হয়েছে' : 'Member restored'));
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveMyRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me) return;
    setSavingRoom(true);
    try {
      await updateMyMemberProfile(mess.id, me.uid, {
        displayName: me.displayName,
        roomLabel: myRoom.trim(),
      });
      onToast(t.savedSuccess);
    } catch (err) {
      onToast(parseFirestoreErrorMessage(err, isBn), 'error');
    } finally {
      setSavingRoom(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white tracking-tight">{t.membersTitle}</h2>
        <p className="text-sm text-zinc-400 mt-0.5">{t.membersSubtitle}</p>
      </div>

      {/* Invite Link & Code Card */}
      <div className="p-6 glass-card rounded-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">{t.inviteCardTitle}</h3>
            <p className="text-sm text-zinc-400 mt-1 max-w-xl">{t.inviteCardDesc}</p>
          </div>
          {isAdmin && (
            <div className="shrink-0">
              {confirmRotate ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={rotating}
                    onClick={handleRotateCode}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E11D48] text-white text-xs font-semibold"
                  >
                    {rotating && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t.confirmDelete}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRotate(false)}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.08] text-zinc-300 text-xs"
                  >
                    {t.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRotate(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t.rotateCode}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <div className="text-xs text-zinc-500 mb-1.5">{t.inviteCodeText}</div>
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#09090B] border border-white/10 rounded-lg">
              <span className="font-mono font-bold tracking-wider text-white">{mess.inviteCode}</span>
              <button
                type="button"
                onClick={() => copyText(mess.inviteCode, 'code')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#F43F5E] hover:text-white transition-colors shrink-0"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? t.codeCopied : t.copyCode}
              </button>
            </div>
          </div>

          <div className="md:col-span-8">
            <div className="text-xs text-zinc-500 mb-1.5">{t.shareLinkText}</div>
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#09090B] border border-white/10 rounded-lg">
              <Link2 className="w-4 h-4 text-zinc-500 shrink-0" />
              <span className="text-xs font-mono text-zinc-300 truncate flex-1">{shareUrl}</span>
              <button
                type="button"
                onClick={() => copyText(shareUrl, 'link')}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? t.inviteCopied : t.copyInviteLink}
              </button>
            </div>
          </div>
        </div>
        {confirmRotate && <p className="text-xs text-amber-400">{t.rotateCodeConfirm}</p>}
      </div>

      {/* Personal Room Quick Edit */}
      {me && (
        <form onSubmit={handleSaveMyRoom} className="flex flex-col sm:flex-row sm:items-end gap-3 p-5 glass-card rounded-2xl">
          <div className="flex-1 max-w-xs">
            <label className="block text-xs text-zinc-400 mb-1.5" htmlFor="my-room-label">
              {t.roomLabel} ({me.displayName})
            </label>
            <input
              id="my-room-label"
              type="text"
              maxLength={30}
              value={myRoom}
              onChange={(e) => setMyRoom(e.target.value)}
              placeholder={t.roomPlaceholder}
              className="w-full px-3 py-2 bg-[#09090B] border border-white/10 focus:border-[#E11D48] focus:outline-none rounded-lg text-sm text-white placeholder:text-zinc-600"
            />
          </div>
          <button
            type="submit"
            disabled={savingRoom}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            {savingRoom && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t.updateMyRoom}
          </button>
        </form>
      )}

      {/* Active Members Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/[0.06] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            {t.activeStatus} ({activeMembers.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-zinc-500 border-b border-white/[0.06]">
                <th className="py-3 px-6 font-medium">{t.displayName}</th>
                <th className="py-3 px-3 font-medium">{t.roomLabel}</th>
                <th className="py-3 px-3 font-medium">{isBn ? 'ভূমিকা' : 'Role'}</th>
                <th className="py-3 px-6 font-medium text-right">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {activeMembers.map((m) => (
                <tr key={m.uid} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 px-6">
                    <button
                      type="button"
                      onClick={() => onViewMemberProfile(m.uid)}
                      className="flex items-center gap-3 text-left group cursor-pointer"
                    >
                      <MemberAvatar
                        name={m.displayName}
                        seed={m.uid}
                        photoURL={m.photoURL}
                        size="sm"
                        className="group-hover:ring-2 group-hover:ring-[#FF5A5F]/50 transition"
                      />
                      <div>
                        <div className="font-medium text-zinc-100 group-hover:text-[#FF7A7E] transition-colors">
                          {m.displayName}{' '}
                          {m.uid === currentUserUid && (
                            <span className="text-xs text-zinc-500 font-normal">({isBn ? 'আপনি' : 'You'})</span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-500">
                          {m.memberCode || generateMemberCode(m.uid)}
                        </div>
                      </div>
                    </button>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-zinc-400">{m.roomLabel || '—'}</td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`text-xs font-medium ${
                        m.role === 'admin'
                          ? 'text-[#F43F5E]'
                          : m.role === 'manager'
                            ? 'text-[#3B82F6]'
                            : 'text-zinc-300'
                      }`}
                    >
                      {m.role === 'admin' ? t.roleAdmin : m.role === 'manager' ? t.roleManager : t.roleMember}
                    </span>
                  </td>
                  <td className="py-3.5 px-6 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onViewMemberProfile(m.uid)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t.viewProfile}
                      </button>

                      {isAdmin && (
                        <>
                          <select
                            aria-label="Member role"
                            disabled={busyUid === m.uid}
                            value={m.role}
                            onChange={(e) => handleRoleChange(m, e.target.value as MemberRole)}
                            className="px-2 py-1.5 rounded bg-[#09090B] border border-white/10 text-zinc-200 text-xs focus:border-[#FF5A5F] focus:outline-none cursor-pointer disabled:opacity-40"
                          >
                            <option value="member">{t.roleMember}</option>
                            <option value="manager">{t.roleManager}</option>
                            <option value="admin">{t.roleAdmin}</option>
                          </select>

                          {m.uid !== currentUserUid && (
                            <button
                              type="button"
                              disabled={busyUid === m.uid}
                              onClick={() => handleStatusChange(m, 'removed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/[0.04] hover:bg-[#E11D48]/20 text-zinc-400 hover:text-[#F43F5E] text-xs transition-colors cursor-pointer"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              {t.removeMember}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Removed Members Section */}
      {isAdmin && removedMembers.length > 0 && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.06]">
            <h3 className="text-sm font-semibold text-zinc-300">{t.removedSectionTitle}</h3>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {removedMembers.map((m) => (
              <div key={m.uid} className="px-6 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm text-zinc-300">{m.displayName}</div>
                  <div className="text-xs text-zinc-500">{t.removedStatus}</div>
                </div>
                <button
                  type="button"
                  disabled={busyUid === m.uid}
                  onClick={() => handleStatusChange(m, 'active')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-emerald-500/20 text-zinc-200 hover:text-emerald-300 text-xs font-medium transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {t.reactivateMember}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
