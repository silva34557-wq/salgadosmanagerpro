import React, { useState } from 'react';
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { TabType, Transaction } from './types';
import { Factory } from './components/Factory';
import { Stall } from './components/Stall';
import { Factory as FactoryIcon, Store, Download, X, Calendar, Layers, Check } from 'lucide-react';

type ReportPeriod = 'daily' | 'weekly' | 'monthly';
type ReportScope = 'all' | 'factory' | 'stall';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('FABRICA');
  
  // Report Modal State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('daily');
  const [reportScope, setReportScope] = useState<ReportScope>('all');

  const handleDownloadReport = () => {
    try {
      const doc = new jsPDF();
      const now = new Date();
      
      // Fetch data
      const saved = localStorage.getItem('salgados_app_data_v1');
      const allTransactions: Transaction[] = saved ? JSON.parse(saved) : [];
      
      // --- 1. Filter by Date ---
      let filteredByDate = allTransactions;
      let dateLabel = "";
      
      if (reportPeriod === 'daily') {
        const startOfDay = new Date(now);
        startOfDay.setHours(0,0,0,0);
        filteredByDate = allTransactions.filter(t => new Date(t.date).getTime() >= startOfDay.getTime());
        dateLabel = `Data: ${now.toLocaleDateString('pt-BR')}`;
      } 
      else if (reportPeriod === 'weekly') {
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay()); // Sunday
        startOfWeek.setHours(0,0,0,0);
        filteredByDate = allTransactions.filter(t => new Date(t.date).getTime() >= startOfWeek.getTime());
        dateLabel = `Semana de: ${startOfWeek.toLocaleDateString('pt-BR')} até ${now.toLocaleDateString('pt-BR')}`;
      } 
      else if (reportPeriod === 'monthly') {
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        filteredByDate = allTransactions.filter(t => {
          const d = new Date(t.date);
          return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        });
        const monthName = now.toLocaleString('pt-BR', { month: 'long' });
        dateLabel = `Mês: ${monthName.charAt(0).toUpperCase() + monthName.slice(1)}/${currentYear}`;
      }

      // --- Helper Functions ---
      const formatMoney = (val: number) => 
        new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
      
      const sum = (items: Transaction[]) => items.reduce((acc, t) => acc + (t.value || 0), 0);

      // --- PDF Header ---
      doc.setFontSize(18);
      const titlePrefix = reportPeriod === 'daily' ? 'Diário' : reportPeriod === 'weekly' ? 'Semanal' : 'Mensal';
      doc.text(`Relatório ${titlePrefix} - Salgados Manager`, 14, 20);
      
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(dateLabel, 14, 28);
      
      let finalY = 35;
      let grandTotalProfit = 0;

      // --- 2. FACTORY SECTION ---
      if (reportScope === 'all' || reportScope === 'factory') {
        const factorySales = filteredByDate.filter(t => t.category === 'FABRICA' && t.subCategory === 'VENDAS');
        const factoryExpenses = filteredByDate.filter(t => t.category === 'FABRICA' && t.subCategory === 'GASTOS');
        
        const fSalesTotal = sum(factorySales);
        const fExpensesTotal = sum(factoryExpenses);
        const fProfit = fSalesTotal - fExpensesTotal;
        grandTotalProfit += fProfit;

        doc.setFontSize(14);
        doc.setTextColor(0);
        doc.text("FÁBRICA", 14, finalY);
        finalY += 5;

        // Sales Table
        if (factorySales.length > 0) {
          doc.setFontSize(10);
          doc.text("Vendas", 14, finalY + 5);
          autoTable(doc, {
            startY: finalY + 7,
            head: [['Data', 'Item', 'Qtd', 'Tipo', 'Valor']],
            body: factorySales.map(t => [
              new Date(t.date).toLocaleDateString('pt-BR'),
              t.item, 
              t.quantity || '-', 
              t.paymentMethod?.replace('_', ' ') || '-', 
              formatMoney(t.value)
            ]),
            theme: 'grid',
            headStyles: { fillColor: [41, 128, 185] },
          });
          // @ts-ignore
          finalY = doc.lastAutoTable.finalY + 10;
        } else {
          doc.setFontSize(10);
          doc.setTextColor(150);
          doc.text("(Sem vendas registradas no período)", 14, finalY + 8);
          finalY += 15;
        }

        // Expenses Table
        if (factoryExpenses.length > 0) {
          doc.setFontSize(10);
          doc.setTextColor(0);
          doc.text("Gastos", 14, finalY);
          autoTable(doc, {
            startY: finalY + 2,
            head: [['Data', 'Item', 'Valor']],
            body: factoryExpenses.map(t => [
              new Date(t.date).toLocaleDateString('pt-BR'),
              t.item, 
              formatMoney(t.value)
            ]),
            theme: 'grid',
            headStyles: { fillColor: [192, 57, 43] },
          });
          // @ts-ignore
          finalY = doc.lastAutoTable.finalY + 10;
        } else {
          finalY += 5;
        }

        // Summary Line
        doc.setFontSize(10);
        doc.setTextColor(0);
        doc.text(`Total Vendas: ${formatMoney(fSalesTotal)}`, 14, finalY);
        doc.text(`Total Gastos: ${formatMoney(fExpensesTotal)}`, 80, finalY);
        doc.setFont("helvetica", "bold");
        doc.text(`Lucro Fábrica: ${formatMoney(fProfit)}`, 140, finalY);
        
        finalY += 15;
        doc.setDrawColor(200);
        doc.line(14, finalY - 8, 196, finalY - 8);
        doc.setFont("helvetica", "normal");
      }

      // --- 3. STALL SECTION ---
      if (reportScope === 'all' || reportScope === 'stall') {
        const stallSales = filteredByDate.filter(t => t.category === 'BARRACA' && t.subCategory === 'VENDAS');
        const stallExpenses = filteredByDate.filter(t => t.category === 'BARRACA' && t.subCategory === 'GASTOS');
        
        const sSalesTotal = sum(stallSales);
        const sExpensesTotal = sum(stallExpenses);
        const sProfit = sSalesTotal - sExpensesTotal;
        grandTotalProfit += sProfit;

        doc.setFontSize(14);
        doc.setTextColor(0);
        doc.text("BARRACA", 14, finalY);
        finalY += 5;

        if (stallSales.length > 0) {
          doc.setFontSize(10);
          doc.text("Vendas e Estoque", 14, finalY + 5);
          autoTable(doc, {
            startY: finalY + 7,
            head: [['Data', 'Item', 'Vendeu', 'Preço', 'Total']],
            body: stallSales.map(t => [
              new Date(t.date).toLocaleDateString('pt-BR'),
              t.item, 
              t.quantity || 0,
              formatMoney(t.unitPrice || 0),
              formatMoney(t.value)
            ]),
            theme: 'grid',
            headStyles: { fillColor: [211, 84, 0] },
          });
          // @ts-ignore
          finalY = doc.lastAutoTable.finalY + 10;
        } else {
          doc.setFontSize(10);
          doc.setTextColor(150);
          doc.text("(Sem vendas registradas no período)", 14, finalY + 8);
          finalY += 15;
        }

        if (stallExpenses.length > 0) {
          doc.setFontSize(10);
          doc.setTextColor(0);
          doc.text("Gastos", 14, finalY);
          autoTable(doc, {
            startY: finalY + 2,
            head: [['Data', 'Item', 'Valor']],
            body: stallExpenses.map(t => [
              new Date(t.date).toLocaleDateString('pt-BR'),
              t.item, 
              formatMoney(t.value)
            ]),
            theme: 'grid',
            headStyles: { fillColor: [192, 57, 43] },
          });
          // @ts-ignore
          finalY = doc.lastAutoTable.finalY + 10;
        } else {
          finalY += 5;
        }

        doc.setFontSize(10);
        doc.setTextColor(0);
        doc.text(`Total Vendas: ${formatMoney(sSalesTotal)}`, 14, finalY);
        doc.text(`Total Gastos: ${formatMoney(sExpensesTotal)}`, 80, finalY);
        doc.setFont("helvetica", "bold");
        doc.text(`Lucro Barraca: ${formatMoney(sProfit)}`, 140, finalY);
      }

      // --- GRAND TOTAL ---
      if (reportScope === 'all') {
        finalY += 15;
        doc.setFillColor(240, 240, 240);
        doc.rect(14, finalY - 5, 182, 20, 'F');
        
        doc.setFontSize(12);
        doc.setTextColor(0);
        doc.text("RESULTADO TOTAL DO PERÍODO", 20, finalY + 8);
        
        doc.setFontSize(14);
        if (grandTotalProfit >= 0) doc.setTextColor(39, 174, 96);
        else doc.setTextColor(192, 57, 43);
        
        doc.text(formatMoney(grandTotalProfit), 140, finalY + 8);
      }

      // Save
      doc.save(`Relatorio_${reportScope}_${reportPeriod}_${now.getTime()}.pdf`);
      setIsReportModalOpen(false); // Close modal

    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      alert("Erro ao gerar PDF.");
    }
  };

  return (
    <div className="min-h-screen pb-12 relative">
      {/* Header */}
      <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-orange-500 p-2 rounded-lg">
              <FactoryIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Salgados Manager</h1>
              <p className="text-xs text-slate-400">Controle de Produção e Vendas</p>
            </div>
          </div>
          
          <button 
            onClick={() => setIsReportModalOpen(true)}
            className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white px-4 py-2 rounded-lg transition-all text-sm font-medium border border-slate-700 active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Relatório PDF</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        
        {/* Main Tab Navigation */}
        <nav className="flex mb-8 bg-white p-1.5 rounded-xl shadow-sm border border-slate-200">
          <button
            onClick={() => setActiveTab('FABRICA')}
            className={`flex-1 flex items-center justify-center gap-3 py-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
              activeTab === 'FABRICA'
                ? 'bg-slate-800 text-white shadow-md'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <FactoryIcon className="w-5 h-5" />
            FÁBRICA
          </button>
          <button
            onClick={() => setActiveTab('BARRACA')}
            className={`flex-1 flex items-center justify-center gap-3 py-3 rounded-lg text-sm font-semibold transition-all duration-200 ${
              activeTab === 'BARRACA'
                ? 'bg-orange-600 text-white shadow-md'
                : 'text-slate-500 hover:bg-slate-50'
            }`}
          >
            <Store className="w-5 h-5" />
            BARRACA
          </button>
        </nav>

        {/* Tab Content */}
        {activeTab === 'FABRICA' ? <Factory /> : <Stall />}

      </main>

      {/* Report Configuration Modal */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-10 sm:zoom-in-95 duration-200">
            <div className="px-5 py-4 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="font-semibold flex items-center gap-2">
                <Download className="w-4 h-4" /> Baixar Relatório
              </h3>
              <button onClick={() => setIsReportModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              
              {/* Period Selection */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Calendar className="w-3 h-3" /> Período
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'daily', label: 'Hoje' },
                    { id: 'weekly', label: 'Semana' },
                    { id: 'monthly', label: 'Mês' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setReportPeriod(opt.id as ReportPeriod)}
                      className={`py-2 px-2 rounded-lg text-sm font-medium border transition-all ${
                        reportPeriod === opt.id
                          ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-100'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scope Selection */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Layers className="w-3 h-3" /> Tipo de Relatório
                </label>
                <div className="space-y-2">
                  {[
                    { id: 'all', label: 'Completo (Fábrica + Barraca)' },
                    { id: 'factory', label: 'Apenas Fábrica' },
                    { id: 'stall', label: 'Apenas Barraca' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setReportScope(opt.id as ReportScope)}
                      className={`w-full py-3 px-4 rounded-lg text-sm font-medium border text-left flex items-center justify-between transition-all ${
                        reportScope === opt.id
                          ? 'bg-slate-800 text-white border-slate-800 shadow-md'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                      {reportScope === opt.id && <Check className="w-4 h-4" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex gap-3">
                <button
                  onClick={() => setIsReportModalOpen(false)}
                  className="flex-1 py-3 px-4 rounded-lg font-medium text-slate-600 hover:bg-slate-100 transition-colors border border-transparent"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDownloadReport}
                  className="flex-1 py-3 px-4 rounded-lg font-bold text-white bg-green-600 hover:bg-green-700 shadow-lg shadow-green-200 transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" /> Baixar PDF
                </button>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;