import React, { useState } from 'react';
import { computePulleyDynamics, formatNum } from '../utils/physicsEngine';

export const GuideView: React.FC = () => {
  const [sampleMass, setSampleMass] = useState(6);
  const [sampleForce, setSampleForce] = useState(72);
  const [sampleHLoad, setSampleHLoad] = useState(2);
  const [sampleVLoad, setSampleVLoad] = useState(1.5);

  const g = 10;
  const fixedDyn = computePulleyDynamics({
    pulleyType: 'fixed',
    massKg: sampleMass,
    forceN: sampleForce,
    g,
  });
  const movableDyn = computePulleyDynamics({
    pulleyType: 'movable',
    massKg: sampleMass,
    pulleyMassKg: 0,
    forceN: sampleForce,
    g,
  });

  return (
    <div className="space-y-6">
      {/* Intro & Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Tərpənməz Blok */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">Sadə Mexanizm · 1x Nisbət</div>
            <h2 className="text-xl font-display font-bold text-slate-900">Tərpənməz Blok</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Fırlanma oxu tərpənməz dayağa bərkidilmiş blokdur. Yükü qaldırarkən blok özü yuxarı-aşağı hərəkət etmir, yalnız qüvvənin istiqamətini dəyişir.
            </p>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-2 text-sm">
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Yükün çəkisi</span>
              <span className="font-mono font-semibold text-slate-900">P = m · g</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Bərabərsürətli qaldırma qüvvəsi</span>
              <span className="font-mono font-semibold text-slate-900">F = P</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Hündürlük (məsafə) əlaqəsi</span>
              <span className="font-mono font-semibold text-sky-700">h_ip = h_yük</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Sürət əlaqəsi</span>
              <span className="font-mono font-semibold text-sky-700">v_ip = v_yük</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Təcil əlaqəsi (F &gt; P olduqda)</span>
              <span className="font-mono font-semibold text-sky-700">a_ip = a_yük = (F - P) / m</span>
            </div>
          </div>
        </div>

        {/* Tərpənən Blok */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-sky-700">Qüvvədə 2x Qazanc · Mexanikanın Qızıl Qaydası</div>
            <h2 className="text-xl font-display font-bold text-slate-900">Tərpənən Blok (İdeal)</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Fırlanma oxu yüklə birlikdə hərəkət edən blokdur. Yükü iki ip qolu saxladığı üçün qüvvədə 2 dəfə qazanc verir, lakin məsafə, sürət və təcildə 2 dəfə fərq yaranır.
            </p>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-2 text-sm">
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Yükün çəkisi</span>
              <span className="font-mono font-semibold text-slate-900">P = m · g</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Bərabərsürətli qaldırma qüvvəsi</span>
              <span className="font-mono font-semibold text-emerald-700">F = P / 2</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Hündürlük (məsafə) əlaqəsi</span>
              <span className="font-mono font-semibold text-emerald-700">h_ip = 2 · h_yük</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Sürət əlaqəsi</span>
              <span className="font-mono font-semibold text-emerald-700">v_ip = 2 · v_yük</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-600">Təcil əlaqəsi (2F &gt; P olduqda)</span>
              <span className="font-mono font-semibold text-emerald-700">a_yük = (2F - P) / m · a_ip = 2 · a_yük</span>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Side-by-Side Comparison Calculator */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="text-lg font-display font-bold text-slate-900">
            Canlı Müqayisə Kalkulyatoru
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Kütlə, qüvvə, hündürlük və sürəti dəyişərək eyni yük üçün tərpənməz və tərpənən blokların nəticələrini müqayisə et.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-700">Yükün kütləsi (m)</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{sampleMass} kq</span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              step={1}
              value={sampleMass}
              onChange={(e) => setSampleMass(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-700">Tətbiq olunan qüvvə (F)</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">{sampleForce} N</span>
            </div>
            <input
              type="range"
              min={10}
              max={180}
              step={2}
              value={sampleForce}
              onChange={(e) => setSampleForce(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-700">Yükün hündürlüyü (h_yük)</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{sampleHLoad} m</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.5}
              value={sampleHLoad}
              onChange={(e) => setSampleHLoad(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-700">Yükün sürəti (v_yük)</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{sampleVLoad} m/s</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.5}
              value={sampleVLoad}
              onChange={(e) => setSampleVLoad(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        {/* Comparison Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Fiziki kəmiyyət</th>
                <th className="py-2.5 px-4 font-semibold">Tərpənməz blok</th>
                <th className="py-2.5 pl-4 font-semibold text-sky-800">Tərpənən blok (ideal)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              <tr>
                <td className="py-2.5 pr-4 font-sans text-slate-700">Yükün çəkisi (P = mg)</td>
                <td className="py-2.5 px-4 text-slate-900">{fixedDyn.loadWeightN} N</td>
                <td className="py-2.5 pl-4 text-slate-900">{movableDyn.loadWeightN} N</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans text-slate-700">Tarazlıq qüvvəsi (F_tarazlıq)</td>
                <td className="py-2.5 px-4 text-slate-900">{formatNum(fixedDyn.equilibriumForceN, 1)} N</td>
                <td className="py-2.5 pl-4 text-emerald-700 font-semibold">{formatNum(movableDyn.equilibriumForceN, 1)} N</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans text-slate-700">İpin çəkilmə məsafəsi (h_ip)</td>
                <td className="py-2.5 px-4 text-slate-900">{formatNum(sampleHLoad, 1)} m</td>
                <td className="py-2.5 pl-4 text-emerald-700 font-semibold">{formatNum(sampleHLoad * 2, 1)} m</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans text-slate-700">İpin sürəti (v_ip)</td>
                <td className="py-2.5 px-4 text-slate-900">{formatNum(sampleVLoad, 1)} m/s</td>
                <td className="py-2.5 pl-4 text-emerald-700 font-semibold">{formatNum(sampleVLoad * 2, 1)} m/s</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans text-slate-700">Yükün təcili (a_yük, verilmiş F={sampleForce}N)</td>
                <td className="py-2.5 px-4 text-slate-900">{formatNum(fixedDyn.loadAccel, 2)} m/s²</td>
                <td className="py-2.5 pl-4 text-sky-700 font-semibold">{formatNum(movableDyn.loadAccel, 2)} m/s²</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-sans text-slate-700">İpin təcili (a_ip, verilmiş F={sampleForce}N)</td>
                <td className="py-2.5 px-4 text-slate-900">{formatNum(fixedDyn.ropeAccel, 2)} m/s²</td>
                <td className="py-2.5 pl-4 text-emerald-700 font-semibold">{formatNum(movableDyn.ropeAccel, 2)} m/s²</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
