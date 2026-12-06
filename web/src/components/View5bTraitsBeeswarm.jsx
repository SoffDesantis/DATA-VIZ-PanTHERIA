{/* Area Grafico Ibrida: Canvas (beeswarm + fasci di Bézier) + SVG (card, assi e hover) */}
        <div ref={containerRef} className="w-full overflow-x-auto">
          <div className="relative min-w-[740px]" style={{ width: `${width}px`, height: `${H}px` }}>
            {/* Strato 1: Card di sfondo e assi nativi */}
            <svg
              width={width}
              height={H}
              className="absolute inset-0 pointer-events-none select-none"
            >
              {packedColumns.map((col) => (
                <g key={col.id}>
                  <rect
                    x={col.cardX}
                    y={0}
                    width={colW}
                    height={H}
                    rx={10}
                    fill="#0B1120"
                    stroke="#1E293B"
                    strokeWidth={1.2}
                  />
                  <text
                    x={col.centerX}
                    y={21}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="12"
                    fontWeight="800"
                  >
                    {col.label}
                  </text>
                  <text
                    x={col.centerX}
                    y={36}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {col.unit} • n={col.n}
                  </text>

                  {/* Linee guida orizzontali */}
                  {col.ticks.map((tk) => {
                    const y = valToY(col, tk.v);
                    return (
                      <line
                        key={tk.label}
                        x1={col.cardX + 10}
                        y1={y}
                        x2={col.cardX + colW - 10}
                        y2={y}
                        stroke="#1E293B"
                        strokeDasharray="2 3"
                      />
                    );
                  })}
                </g>
              ))}
            </svg>

            {/* Strato 2: Canvas ad alta densità (punti beeswarm + curve gruppo) */}
            <canvas
              ref={canvasRef}
              style={{ width: `${width}px`, height: `${H}px` }}
              className="absolute inset-0 pointer-events-none"
            />

            {/* Strato 3: SVG interattivo per tacche leggibili, mediane, callout e hover */}
            <svg
              width={width}
              height={H}
              className="relative z-10 cursor-crosshair select-none"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoveredId(null)}
            >
              {/* Etichette unità sopra i punti con contorno scuro di stacco */}
              {packedColumns.map((col) =>
                col.ticks.map((tk) => {
                  const y = valToY(col, tk.v);
                  return (
                    <text
                      key={`lbl-${col.id}-${tk.label}`}
                      x={col.cardX + 10}
                      y={y - 3}
                      fill="#CBD5E1"
                      stroke="#0B1120"
                      strokeWidth="3"
                      paintOrder="stroke"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {tk.label}
                    </text>
                  );
                })
              )}

              {/* Marcatori mediane per colonna (Mediana globale vs Mediana gruppo) */}
              {packedColumns.map((col) => (
                <g key={`med-${col.id}`}>
                  {col.globalMedianY != null && (
                    <>
                      <line
                        x1={col.centerX - 20}
                        y1={col.globalMedianY}
                        x2={col.centerX + 20}
                        y2={col.globalMedianY}
                        stroke="#0B1120"
                        strokeWidth="4.5"
                      />
                      <line
                        x1={col.centerX - 19}
                        y1={col.globalMedianY}
                        x2={col.centerX + 19}
                        y2={col.globalMedianY}
                        stroke="#F8FAFC"
                        strokeWidth="2"
                      />
                    </>
                  )}
                  {col.groupMedianY != null && (
                    <>
                      <line
                        x1={col.centerX - 24}
                        y1={col.groupMedianY}
                        x2={col.centerX + 24}
                        y2={col.groupMedianY}
                        stroke="#0B1120"
                        strokeWidth="5"
                      />
                      <line
                        x1={col.centerX - 23}
                        y1={col.groupMedianY}
                        x2={col.centerX + 23}
                        y2={col.groupMedianY}
                        stroke={PALETTE.userAnimal}
                        strokeWidth="2.6"
                      />
                    </>
                  )}
                </g>
              ))}

              {/* Etichette dirette per 3 specie rappresentative (evitando collisione con l'header) */}
              {!hoveredSpecies &&
                calloutSpecies.map(({ sp, pts }) => {
                  const pLast = pts[4];
                  const labelY = pLast.y < TOP_PAD + 16 ? pLast.y + 13 : pLast.y - 6;
                  return (
                    <g key={`call-${sp.id}`}>
                      <circle
                        cx={pLast.x}
                        cy={pLast.y}
                        r={3.5}
                        fill="#FFFFFF"
                        stroke="#0F172A"
                        strokeWidth="1.2"
                      />
                      <text
                        x={Math.min(width - 8, pLast.x - 6)}
                        y={labelY}
                        textAnchor="end"
                        fill="#F1F5F9"
                        stroke="#0B1120"
                        strokeWidth="3"
                        paintOrder="stroke"
                        fontSize="10"
                        fontStyle="italic"
                        fontWeight="600"
                      >
                        {sp.binomial}
                      </text>
                    </g>
                  );
                })}

              {/* Curva e nodi evidenziati della specie sotto il cursore */}
              {hoveredSpecies && hoveredPts && (
                <g>
                  {hoveredBezierPath && (
                    <path
                      d={hoveredBezierPath}
                      fill="none"
                      stroke={PALETTE.userAnimal}
                      strokeWidth="2.6"
                    />
                  )}
                  {hoveredPts.map((pt, idx) =>
                    pt ? (
                      <g key={idx}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={5}
                          fill={PALETTE.userAnimal}
                          stroke="#0F172A"
                          strokeWidth="1.5"
                        />
                        <text
                          x={pt.x}
                          y={pt.y < TOP_PAD + 18 ? pt.y + 15 : pt.y - 8}
                          textAnchor="middle"
                          fill="#FACC15"
                          stroke="#0B1120"
                          strokeWidth="3"
                          paintOrder="stroke"
                          fontSize="10"
                          fontWeight="800"
                          fontFamily="monospace"
                        >
                          {COLUMNS[idx].formatVal(hoveredSpecies)}
                        </text>
                      </g>
                    ) : null
                  )}
                </g>
              )}
            </svg>
          </div>
        </div>