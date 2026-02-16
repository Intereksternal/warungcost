import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  title: string;
  message: string | React.ReactNode;
  confirmLabel?: string;
  isDanger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmationModal: React.FC<Props> = ({ 
  isOpen, title, message, confirmLabel = "YA, LANJUTKAN", isDanger = false, onConfirm, onCancel 
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm animate-in fade-in" onClick={onCancel}></div>
      <div className="relative bg-[#161826] border border-white/10 w-full max-w-md rounded-2xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-start gap-4 mb-4">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${isDanger ? 'bg-red-500/10 text-red-500' : 'bg-orange-500/10 text-orange-500'}`}>
            <AlertTriangle size={24} />
          </div>
          <div className="flex-1">
             <h3 className="text-lg font-black text-white italic uppercase">{title}</h3>
             <div className="text-sm text-gray-400 mt-1 leading-relaxed">{message}</div>
          </div>
          <button onClick={onCancel} className="text-gray-500 hover:text-white"><X size={20}/></button>
        </div>
        
        <div className="flex justify-end gap-3 mt-6">
           <button 
             onClick={onCancel} 
             className="px-4 py-2 rounded-lg font-black uppercase italic text-[10px] text-gray-400 hover:bg-white/5 transition-all"
           >
             BATAL
           </button>
           <button 
             onClick={() => { onConfirm(); onCancel(); }} 
             className={`px-6 py-2 rounded-lg font-black uppercase italic text-[10px] text-white shadow-lg transition-all ${isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'}`}
           >
             {confirmLabel}
           </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;