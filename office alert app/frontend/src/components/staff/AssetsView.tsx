import React, { FormEvent, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { Edit2, Laptop, Package, Plus, Trash2, X } from 'lucide-react';
import { db } from '../../services/firebase';
import { EMPLOYEE_ACCOUNTS, UserRole } from '../../constants/accounts';

interface CompanyAsset {
  id: string;
  assetNumber: string;
  laptopDetails: string;
  assetType?: AssetType;
  otherProductType?: string;
  assignedEmployeeEmail: string;
  assignedEmployeeName: string;
  createdAt: string;
}

type AssetType = 'Laptop' | 'Hardware' | 'Other';

interface AssetsViewProps {
  user: User;
  role: UserRole;
}

export const AssetsView: React.FC<AssetsViewProps> = ({ user, role }) => {
  const [assets, setAssets] = useState<CompanyAsset[]>([]);
  const [assetType, setAssetType] = useState<AssetType>('Laptop');
  const [otherProductType, setOtherProductType] = useState('');
  const [assetNumber, setAssetNumber] = useState('');
  const [laptopDetails, setLaptopDetails] = useState('');
  const [assignedEmployeeEmail, setAssignedEmployeeEmail] = useState<string>(
    EMPLOYEE_ACCOUNTS[0].email
  );
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user.email) {
      setError('The signed-in account does not have an email address.');
      setLoading(false);
      return;
    }

    const assetsRef = collection(db, 'assets');
    const assetsQuery = role === 'admin'
      ? assetsRef
      : query(assetsRef, where('assignedEmployeeEmail', '==', user.email.toLowerCase()));

    return onSnapshot(
      assetsQuery,
      (snapshot) => {
        setAssets(
          snapshot.docs.map((asset) => ({
            ...asset.data(),
            id: asset.id,
          })) as CompanyAsset[]
        );
        setError(null);
        setLoading(false);
      },
      (cause) => {
        setError(cause.message || 'Could not load company assets.');
        setLoading(false);
      }
    );
  }, [role, user.email]);

  const resetForm = () => {
    setAssetType('Laptop');
    setOtherProductType('');
    setAssetNumber('');
    setLaptopDetails('');
    setAssignedEmployeeEmail(EMPLOYEE_ACCOUNTS[0].email);
    setEditingAssetId(null);
  };

  const handleSaveAsset = async (event: FormEvent) => {
    event.preventDefault();
    const assignedEmployee = EMPLOYEE_ACCOUNTS.find(
      (employee) => employee.email === assignedEmployeeEmail
    );
    if (role !== 'admin' || (assetType === 'Laptop' && !assignedEmployee)) {
      setError('Select an authorized employee to assign this laptop.');
      return;
    }
    if (assetType === 'Other' && !otherProductType.trim()) {
      setError('Enter the type of product for this asset.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const assetDetails = {
        assetNumber: assetNumber.trim(),
        laptopDetails: laptopDetails.trim(),
        assetType,
        otherProductType: assetType === 'Other' ? otherProductType.trim() : '',
        assignedEmployeeEmail:
          assetType === 'Laptop' && assignedEmployee ? assignedEmployee.email : '',
        assignedEmployeeName:
          assetType === 'Laptop' && assignedEmployee ? assignedEmployee.name : '',
      };

      if (editingAssetId) {
        await updateDoc(doc(db, 'assets', editingAssetId), assetDetails);
      } else {
        await addDoc(collection(db, 'assets'), {
          ...assetDetails,
          createdAt: new Date().toISOString(),
        });
      }
      resetForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the asset.');
    } finally {
      setSaving(false);
    }
  };

  const handleEditAsset = (asset: CompanyAsset) => {
    const type = asset.assetType || 'Laptop';
    setEditingAssetId(asset.id);
    setAssetType(type);
    setOtherProductType(type === 'Other' ? asset.otherProductType || '' : '');
    setAssetNumber(asset.assetNumber);
    setLaptopDetails(asset.laptopDetails);
    setAssignedEmployeeEmail(
      type === 'Laptop'
        ? asset.assignedEmployeeEmail
        : ''
    );
    setError(null);
  };

  const handleDeleteAsset = async (assetId: string) => {
    if (role !== 'admin') return;
    setError(null);
    setSaving(true);
    try {
      await deleteDoc(doc(db, 'assets', assetId));
      if (editingAssetId === assetId) resetForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove this asset.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Assets</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Company devices and their assigned holders.
        </p>
      </header>

      {role === 'admin' && (
        <form
          onSubmit={handleSaveAsset}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2"
        >
          <h2 className="font-bold text-slate-900 dark:text-white md:col-span-2">
            {editingAssetId ? 'Edit asset' : 'Add asset'}
          </h2>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Asset type *
            <select
              required
              value={assetType}
              onChange={(event) => {
                const value = event.target.value;
                if (value !== 'Laptop' && value !== 'Hardware' && value !== 'Other') {
                  return;
                }
                const nextType: AssetType = value;
                setAssetType(nextType);
                setError(null);
                if (nextType !== 'Laptop') {
                  setAssignedEmployeeEmail('');
                } else if (!assignedEmployeeEmail) {
                  setAssignedEmployeeEmail(EMPLOYEE_ACCOUNTS[0].email);
                }
                if (nextType !== 'Other') setOtherProductType('');
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="Laptop">Laptop</option>
              <option value="Hardware">Hardware</option>
              <option value="Other">Other</option>
            </select>
          </label>
          {assetType === 'Other' && (
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Product type *
              <input
                required
                value={otherProductType}
                onChange={(event) => setOtherProductType(event.target.value)}
                placeholder="e.g. Monitor, keyboard, or webcam"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          )}
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {assetType} asset number *
            <input
              required
              value={assetNumber}
              onChange={(event) => setAssetNumber(event.target.value)}
              placeholder="e.g. LAP-001"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Assigned employee email{assetType === 'Laptop' ? ' *' : ''}
            <select
              required={assetType === 'Laptop'}
              disabled={assetType !== 'Laptop'}
              value={assignedEmployeeEmail}
              onChange={(event) => setAssignedEmployeeEmail(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
            >
              {assetType !== 'Laptop' && (
                <option value="">Not assigned for this asset type</option>
              )}
              {EMPLOYEE_ACCOUNTS.map((employee) => (
                <option key={employee.email} value={employee.email}>
                  {employee.name} ({employee.email})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 md:col-span-2">
            {assetType} details / specifications *
            <textarea
              required
              rows={3}
              value={laptopDetails}
              onChange={(event) => setLaptopDetails(event.target.value)}
              placeholder="Make, model, CPU, RAM, storage, and other specifications"
              className="mt-1 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60 md:col-span-2 md:justify-self-end"
          >
            {editingAssetId ? <Edit2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving
              ? 'Saving asset…'
              : editingAssetId
                ? 'Save changes'
                : 'Add asset'}
          </button>
          {editingAssetId && (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 md:col-span-2 md:justify-self-end"
            >
              <X className="h-4 w-4" />
              Cancel edit
            </button>
          )}
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading assets…</p>
      ) : assets.length > 0 ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {assets.map((asset) => (
            <li
              key={asset.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {!asset.assetType || asset.assetType === 'Laptop' ? (
                      <Laptop className="h-5 w-5" />
                    ) : (
                      <Package className="h-5 w-5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-bold text-slate-900 dark:text-white">
                      {asset.assetNumber}
                    </h2>
                    <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {asset.assetType || 'Laptop'}
                      {asset.assetType === 'Other' && asset.otherProductType
                        ? ` · ${asset.otherProductType}`
                        : ''}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {asset.laptopDetails}
                    </p>
                    {asset.assignedEmployeeEmail ? (
                      <>
                        <p className="mt-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                          Assigned to {asset.assignedEmployeeName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {asset.assignedEmployeeEmail}
                        </p>
                      </>
                    ) : (
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        Not assigned to an employee
                      </p>
                    )}
                  </div>
                </div>
                {role === 'admin' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit asset ${asset.assetNumber}`}
                      onClick={() => handleEditAsset(asset)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/40"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete asset ${asset.assetNumber}`}
                      disabled={saving}
                      onClick={() => void handleDeleteAsset(asset.id)}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          {role === 'admin' ? 'No company assets have been added yet.' : 'No assets are assigned to you yet.'}
        </p>
      )}
    </div>
  );
};
