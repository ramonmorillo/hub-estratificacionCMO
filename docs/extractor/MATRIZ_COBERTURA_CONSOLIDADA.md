# Matriz de cobertura consolidada — 11 herramientas (diciembre de 2026)

Generada automáticamente a partir de los adaptadores (`cmo-design-system/tools/cmo-coverage-matrix.mjs`); no se ha editado a mano ni validado clínicamente.

## Cómo leerla
- **Datos objetivos**: variables, dimensión, tipo, resolución y nº de reglas son los declarados en cada adaptador. «whenNegated explícito» lista las reglas cuya mención negada se resuelve de forma declarada (la regla por defecto del núcleo se describe en `AUDITORIA_NEGACION.md`).
- **Resolución**: `extractable` = extraíble directamente; `derivable` = por regla documentada del modelo; `manual` = juicio o entrevista (el extractor nunca la da por firme). Los pesos y puntos de corte **no** se reproducen aquí: viven en el modelo de cada herramienta y no se han tocado.
- **Limitaciones**: la matriz no mide la calidad de extracción (véase la evaluación sintética de cada repositorio, no clínica) ni sustituye la matriz de trazabilidad clínica.
- Matriz más detallada (puntos, definición operativa, limitaciones): Respiratorio en `INVENTARIO_Y_COBERTURA.md` §2. `[PENDIENTE: revisión clínica de las clases por farmacéuticos de cada área]`

## Resumen
| Herramienta | Variables | Extraíble | Derivable | Manual | Otras | Reglas |
|---|---|---|---|---|---|---|
| VIH | 16 | 11 | 2 | 3 | 0 | 31 |
| Respiratorio | 22 | 15 | 4 | 3 | 0 | 58 |
| RCV | 20 | 7 | 4 | 9 | 0 | 27 |
| EM | 28 | 9 | 13 | 6 | 0 | 51 |
| Migraña | 22 | 7 | 10 | 5 | 0 | 51 |
| Inmunomediadas | 32 | 16 | 10 | 6 | 0 | 65 |
| Pediatría | 20 | 11 | 6 | 3 | 0 | 37 |
| Oncohematología | 26 | 12 | 10 | 4 | 0 | 41 |
| Coagulopatías | 26 | 25 | 1 | 0 | 0 | 71 |
| VHB/VHD | 13 | 10 | 2 | 1 | 0 | 42 |
| Raras | 18 | 16 | 1 | 1 | 0 | 57 |

## VIH

Adaptador `cmo-vih` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `pregnancy` | pregnancy | demographic | boolean | extractable | 2 | pregnancy.2→no |
| `ageBand` | ageBand | demographic | select | extractable | 1 | — |
| `comorbidities` | comorbidities | clinical | select | derivable | 1 | — |
| `polypharmacy` | polypharmacy | pharmacotherapy | select | derivable | 2 | polypharmacy.2→review |
| `complexity` | complexity | pharmacotherapy | select | extractable | 2 | — |
| `adherenceArt` | adherenceArt | pharmacotherapy | select | extractable | 2 | adherenceArt.1→good, adherenceArt.2→review |
| `adherenceConcomitant` | adherenceConcomitant | pharmacotherapy | select | extractable | 2 | adherenceConcomitant.1→review, adherenceConcomitant.2→review |
| `hospitalization` | hospitalization | healthCare | select | extractable | 2 | — |
| `qualityOfLife` | qualityOfLife | psychosocial | select | manual | 3 | qualityOfLife.1→review, qualityOfLife.2→review |
| `depression` | depression | psychosocial | boolean | extractable | 1 | depression.1→no |
| `substanceUse` | substanceUse | psychosocial | boolean | extractable | 2 | substanceUse.1→no |
| `neurocognitive` | neurocognitive | neurocognitive | boolean | extractable | 2 | neurocognitive.1→no |
| `frailty` | frailty | frailty | boolean | extractable | 1 | frailty.1→no |
| `socioeconomic` | socioeconomic | socioeconomic | select | manual | 2 | socioeconomic.1→review |
| `viralLoad` | viralLoad | healthResults | select | extractable | 4 | viralLoad.3→review |
| `comorbidityGoals` | comorbidityGoals | healthResults | select | manual | 2 | comorbidityGoals.1→review, comorbidityGoals.2→review |

## Respiratorio

Adaptador `cmo-respiratorio` v3.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `pregnancyPuerperium` | Embarazo o puerperio | demographic |  | extractable | 3 | pregnancyPuerperium.3→no |
| `age` | Edad | demographic | number | extractable | 1 | — |
| `bmi` | IMC | demographic | number | extractable | 1 | — |
| `respComorbidity` | Más de una patología respiratoria que requiera medicación | clinical |  | derivable | 1 | — |
| `nonRespComorbidity` | Comorbilidad no respiratoria con medicación (excluye psiquiátrica) | clinical |  | extractable | 2 | nonRespComorbidity.2→review |
| `mentalDisorder` | Desórdenes mentales o conductuales no transitorios con medicación específica | clinical |  | extractable | 2 | mentalDisorder.2→review |
| `cognitiveSensory` | Deterioro cognitivo-sensorial | clinical |  | extractable | 3 | cognitiveSensory.2→review, cognitiveSensory.3→review |
| `severityOxygen` | Gravedad de la afectación o necesidad de oxigenoterapia | clinical |  | extractable | 6 | severityOxygen.1→review, severityOxygen.2→review, severityOxygen.3→review, severityOxygen.4→review, severityOxygen.5→review |
| `nonAdherence` | Falta de adherencia a cualquier medicamento | treatment |  | extractable | 5 | nonAdherence.4→no, nonAdherence.5→review |
| `worseningMeds` | Medicamentos que pueden empeorar la patología respiratoria | treatment |  | extractable | 1 | worseningMeds.1→review |
| `ismpHighRisk` | Medicamentos de alto riesgo del listado ISMP | treatment |  | extractable | 1 | ismpHighRisk.1→review |
| `pharmGoals` | Objetivos farmacoterapéuticos | treatment |  | manual | 3 | pharmGoals.2→review |
| `polypharmacy` | Polimedicación: seis o más principios activos | treatment |  | derivable | 4 | polypharmacy.4→no |
| `complexHospitalMeds` | Medicamentos hospitalarios complejos | treatment |  | extractable | 2 | complexHospitalMeds.1→review |
| `naiveHospitalTherapy` | Paciente naïve a terapia de uso hospitalario | treatment |  | derivable | 2 | — |
| `medicationChanges6m` | Cambios en cualquier medicación prescrita en los últimos 6 meses | treatment |  | extractable | 3 | — |
| `activeSmoking` | Tabaquismo activo | social |  | extractable | 4 | activeSmoking.3→no |
| `alcoholDrugs` | Alcoholismo y/o drogadicción | social |  | manual | 4 | alcoholDrugs.4→review |
| `occupationalExposure` | Exposición laboral reiterada a partículas, humos, gases, polvo u otros nocivos | social |  | extractable | 3 | occupationalExposure.3→review |
| `socioeconomic` | Condiciones socioeconómicas desfavorables | social |  | manual | 3 | socioeconomic.3→review |
| `qualityOfLife` | Calidad de vida afectada | social |  | extractable | 4 | qualityOfLife.4→no |
| `hospitalUrgency` | ≥2 ingresos y/o ≥2 visitas a urgencias por descompensación respiratoria en el último año | utilization |  | derivable | 0 | — |

## RCV

Adaptador `cmo-riesgo-cardiovascular` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `age` | Edad | demographic |  | extractable | 1 | — |
| `pregnancy` | Embarazo | demographic |  | extractable | 3 | — |
| `nutrition` | Peso / estado nutricional | demographic |  | derivable | 4 | nutrition.1→review, nutrition.2→review, nutrition.3→review |
| `sexRisk` | Sexo en situaciones cardiovasculares específicas | demographic |  | manual | 0 | — |
| `basePathology` | Patología cardiovascular de base | clinical |  | manual | 1 | — |
| `cvComorbidity` | Comorbilidad cardiovascular / combinación de especial riesgo | clinical |  | manual | 0 | — |
| `nonCvComorbidity` | Comorbilidad no cardiovascular | clinical |  | manual | 1 | — |
| `lipids` | Dislipemia / objetivo LDL | clinical |  | manual | 2 | — |
| `severity` | Gravedad de la afectación | clinical |  | manual | 0 | — |
| `lvef` | Fracción de eyección | clinical |  | extractable | 3 | lvef.2→none, lvef.3→review |
| `thromboembolism` | Tromboembolismo | clinical |  | extractable | 1 | thromboembolism.1→none |
| `hypertension` | Hipertensión arterial | clinical |  | extractable | 1 | hypertension.1→none |
| `acuteCare` | Ingresos/urgencias relacionados (últimos 12 meses) | clinical |  | derivable | 0 | — |
| `firstYear` | Primer año tras evento coronario | clinical |  | extractable | 1 | firstYear.1→none |
| `regimenChanges` | Cambios del régimen de medicación | pharmacotherapy |  | extractable | 3 | — |
| `complexity` | Complejidad farmacoterapéutica / polimedicación | pharmacotherapy |  | manual | 1 | complexity.1→review |
| `highRiskMeds` | Medicamentos de alto riesgo | pharmacotherapy |  | derivable | 0 | — |
| `therapyGoals` | Objetivos farmacoterapéuticos | pharmacotherapy |  | manual | 3 | therapyGoals.2→review |
| `adherence` | Adherencia / persistencia | pharmacotherapy |  | manual | 2 | adherence.1→none, adherence.2→review |
| `lifestyle` | Actividad física y tabaquismo | social |  | derivable | 0 | — |

## EM

Adaptador `cmo-em` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `pregnancy` | Embarazo/lactancia/deseo gestacional inminente | demographic | boolean | extractable | 3 | — |
| `age_under_16` | Edad inferior a 16 años | demographic | boolean | derivable | 1 | — |
| `age_over_65` | Edad superior a 65 años | demographic | boolean | derivable | 1 | — |
| `onset_under_20` | Edad de debut inferior a 20 años | demographic | boolean | derivable | 2 | — |
| `onset_over_40` | Edad de debut superior a 40 años | demographic | boolean | derivable | 1 | — |
| `male` | Sexo varón | demographic | boolean | extractable | 2 | male.1→review, male.2→review |
| `non_caucasian` | Etnia no caucásica | demographic | boolean | extractable | 3 | non_caucasian.2→review |
| `progressive_ms` | EM primaria progresiva o secundaria progresiva | clinical | boolean | extractable | 3 | progressive_ms.1→no, progressive_ms.2→review |
| `diagnosis_over_20y` | Más de 20 años de evolución desde el diagnóstico | clinical | boolean | derivable | 3 | — |
| `delay_treatment_over_2y` | Más de 2 años entre síntomas e inicio de tratamiento | clinical | boolean | derivable | 2 | — |
| `relapses_mri` | Tasa anual de brotes o nuevas lesiones en RM | clinical | select | derivable | 0 | — |
| `functional_decline` | Deterioro funcional | clinical | boolean | extractable | 3 | functional_decline.3→no |
| `cognitive_decline` | Deterioro cognitivo | clinical | boolean | extractable | 1 | cognitive_decline.1→no |
| `neuro_psych_comorbidity` | Comorbilidades neurológicas o psiquiátricas | clinical | boolean | manual | 1 | neuro_psych_comorbidity.1→review |
| `non_neuro_comorbidity` | Comorbilidades no neurológicas/no psiquiátricas | clinical | boolean | manual | 1 | non_neuro_comorbidity.1→review |
| `active_oncohematologic` | Comorbilidad oncohematológica activa | clinical | boolean | extractable | 2 | active_oncohematologic.1→no |
| `multimorbidity` | Pluripatología | clinical | boolean | derivable | 1 | multimorbidity.1→no |
| `disease_evolution` | Indicadores de evolución de la enfermedad | clinical | select | derivable | 0 | — |
| `immune_footprint_prior` | Tratamiento previo con importante huella inmunológica | treatment | boolean | derivable | 1 | immune_footprint_prior.1→no |
| `current_immunosuppressants` | Tratamiento actual con inmunosupresores | treatment | boolean | derivable | 1 | — |
| `adverse_events` | Efectos adversos | treatment | select | extractable | 4 | adverse_events.1→review, adverse_events.2→review |
| `non_adherence` | Falta de adherencia | treatment | boolean | manual | 2 | non_adherence.1→no, non_adherence.2→review |
| `polypharmacy` | Polimedicación | treatment | boolean | derivable | 2 | polypharmacy.2→review |
| `high_risk_meds` | Medicamentos de alto riesgo | treatment | boolean | manual | 1 | high_risk_meds.1→review |
| `treatment_changes` | Cambios de tratamiento durante el último año | treatment | select | derivable | 3 | — |
| `smoking` | Hábito tabáquico | social | boolean | extractable | 3 | smoking.3→no |
| `socioeconomic` | Nivel socioeconómico desfavorable | social | boolean | manual | 2 | socioeconomic.1→review |
| `training_barrier` | Formación del paciente | social | boolean | manual | 2 | training_barrier.1→review |

## Migraña

Adaptador `cmo-migrana` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `situacion_reproductiva` | Situación reproductiva | demograficas | select | derivable | 3 | situacion_reproductiva.2→no_aplica, situacion_reproductiva.3→no_aplica |
| `edad` | Edad | demograficas | select | extractable | 1 | — |
| `sexo` | Sexo | demograficas | select | extractable | 2 | sexo.1→review, sexo.2→review |
| `peso_estado_nutricional` | Índice de masa corporal | demograficas | select | derivable | 3 | peso_estado_nutricional.2→review, peso_estado_nutricional.3→review |
| `tipo_frecuencia_migrana` | Frecuencia y tipo de migraña | clinicas | select | extractable | 4 | tipo_frecuencia_migrana.1→review, tipo_frecuencia_migrana.2→review |
| `impacto_discapacidad` | Impacto y discapacidad: HIT-6 y MIDAS | clinicas | select | derivable | 1 | impacto_discapacidad.1→review |
| `comorbilidades_psiquiatricas` | Comorbilidades psiquiátricas | clinicas | select | extractable | 3 | comorbilidades_psiquiatricas.1→review |
| `comorbilidades_no_psiquiatricas` | Comorbilidades no psiquiátricas | clinicas | select | derivable | 1 | — |
| `pluripatologia` | Paciente pluripatológico | clinicas | select | manual | 1 | pluripatologia.1→no |
| `paciente_naive` | Primera visita en Farmacia Hospitalaria | farmacoterapeuticas | select | derivable | 3 | paciente_naive.1→no, paciente_naive.2→review |
| `via_administracion` | Tipo de tratamiento preventivo | farmacoterapeuticas | select | derivable | 1 | — |
| `riesgo_interacciones` | Riesgo de interacciones | farmacoterapeuticas | select | manual | 1 | riesgo_interacciones.1→review |
| `fracasos_anti_cgrp` | Fracasos terapéuticos | farmacoterapeuticas | select | derivable | 2 | — |
| `uso_excesivo_sintomatica` | Uso excesivo de medicación sintomática | farmacoterapeuticas | select | derivable | 3 | uso_excesivo_sintomatica.1→no |
| `cambios_tratamiento` | Cambios en el tratamiento | farmacoterapeuticas | select | derivable | 2 | cambios_tratamiento.2→no |
| `efectos_adversos` | Efectos adversos | farmacoterapeuticas | select | extractable | 5 | efectos_adversos.1→review, efectos_adversos.2→review |
| `falta_adherencia` | Falta de adherencia | farmacoterapeuticas | select | extractable | 3 | falta_adherencia.1→no, falta_adherencia.3→review |
| `medicamentos_alto_riesgo` | Medicamentos de alto riesgo | farmacoterapeuticas | select | manual | 1 | medicamentos_alto_riesgo.1→review |
| `consumo_cafeina` | Consumo de cafeína | sociosanitarias | select | derivable | 4 | consumo_cafeina.2→adecuado, consumo_cafeina.3→review |
| `habitos_sueno` | Hábitos del sueño | sociosanitarias | select | extractable | 3 | habitos_sueno.1→adecuados, habitos_sueno.2→review |
| `nivel_socioeconomico` | Nivel socioeconómico | sociosanitarias | select | manual | 2 | nivel_socioeconomico.1→review, nivel_socioeconomico.2→review |
| `formacion_paciente` | Formación del paciente | sociosanitarias | select | manual | 2 | formacion_paciente.1→review, formacion_paciente.2→review |

## Inmunomediadas

Adaptador `cmo-inmunomediadas` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `sexo_mujer` | Sexo femenino | demografica | select | extractable | 2 | sexo_mujer.1→review, sexo_mujer.2→review |
| `peso_obesidad` | Obesidad (IMC ≥30 kg/m²) | demografica | select | derivable | 3 | peso_obesidad.2→no, peso_obesidad.3→review |
| `embarazada` | Embarazada | demografica | select | extractable | 2 | embarazada.2→no |
| `deseo_embarazo` | Deseo gestacional | demografica | select | extractable | 1 | deseo_embarazo.1→no |
| `alcoholismo_drogas` | Alcoholismo y/o drogadicción | sociosanitaria | select | extractable | 3 | alcoholismo_drogas.1→no |
| `tabaquismo` | Tabaquismo | sociosanitaria | select | extractable | 3 | tabaquismo.3→no |
| `barreras_comunicacion` | Barreras de comunicación | sociosanitaria | select | manual | 1 | barreras_comunicacion.1→no |
| `sin_soporte_social` | Sin soporte social/familiar | sociosanitaria | select | manual | 3 | sin_soporte_social.1→no, sin_soporte_social.3→review |
| `situacion_laboral_dificil` | Actividad laboral dificulta el cumplimiento | sociosanitaria | select | manual | 1 | situacion_laboral_dificil.1→no |
| `calidad_vida_baja` | Calidad de vida disminuida | sociosanitaria | select | manual | 3 | calidad_vida_baja.1→review, calidad_vida_baja.2→review |
| `problemas_psicologicos` | Problemas psicológicos/psiquiátricos | sociosanitaria | select | extractable | 2 | problemas_psicologicos.1→review |
| `deterioro_cognitivo_funcional` | Deterioro cognitivo o dependencia funcional | sociosanitaria | select | extractable | 3 | deterioro_cognitivo_funcional.1→review |
| `comorbilidades_2mas` | ≥2 enfermedades crónicas complejas | clinica | select | derivable | 0 | — |
| `insuficiencia_renal_hepatica` | Insuficiencia renal o hepática | clinica | select | extractable | 3 | insuficiencia_renal_hepatica.1→no |
| `multidisciplinariedad` | ≥2 especialistas por órganos afectados | clinica | select | derivable | 0 | — |
| `hospitalizaciones_urgencias` | ≥1 ingreso/urgencias en los últimos 2 meses | clinica | select | derivable | 2 | — |
| `actividad_enfermedad` | Actividad moderada/alta de la enfermedad | clinica | select | derivable | 4 | actividad_enfermedad.1→no, actividad_enfermedad.2→review |
| `naive_terapia` | Naïve a terapia hospitalaria | farmacoterapeutica | select | extractable | 2 | naive_terapia.1→no |
| `polimedicacion` | Polimedicación (≥6 medicamentos) | farmacoterapeutica | select | derivable | 2 | polimedicacion.2→review |
| `modificacion_regimen` | Modificación del tratamiento en los últimos 6 meses | farmacoterapeutica | select | derivable | 2 | — |
| `medicamento_alto_riesgo` | Medicamento de alto riesgo (ISMP) | farmacoterapeutica | select | manual | 1 | medicamento_alto_riesgo.1→no |
| `interacciones` | Riesgo de interacción clínicamente relevante | farmacoterapeutica | select | manual | 2 | interacciones.1→no |
| `reacciones_adversas` | Reacciones adversas en el último año | farmacoterapeutica | select | derivable | 2 | — |
| `falta_adherencia` | Falta de adherencia | farmacoterapeutica | select | extractable | 2 | falta_adherencia.1→no, falta_adherencia.2→review |
| `medicamento_reciente` | Medicamento comercializado hace menos de 1 año | farmacoterapeutica | select | extractable | 1 | medicamento_reciente.1→no |
| `comorbilidades_cv_diabetes` | Comorbilidades cardiovasculares / síndrome metabólico / diabetes | especifica | select | derivable | 1 | — |
| `discapacidad_funcional` | Disminución de la capacidad funcional / discapacidad | especifica | select | extractable | 2 | discapacidad_funcional.1→no |
| `dolor_presente` | Dolor presente (EVA ≥7) | especifica | select | derivable | 3 | dolor_presente.2→no |
| `complicaciones_intestinales` | Complicaciones intestinales | especifica | select | extractable | 3 | complicaciones_intestinales.1→review |
| `problemas_nutricionales` | Problemas nutricionales | especifica | select | extractable | 2 | problemas_nutricionales.1→no |
| `edad` | Edad | contexto | number | extractable | 1 | — |
| `tipoEI` | Tipo de EI | contexto | select | extractable | 3 | tipoEI.1→review, tipoEI.2→review, tipoEI.3→review |

## Pediatría

Adaptador `cmo-pediatria` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `age` | Edad | demographic | number | extractable | 1 | — |
| `nutritionalStatus` | Peso/Estado nutricional | demographic | yesno | extractable | 3 | nutritionalStatus.1→no |
| `hospitalUrgency` | Ingresos/urgencias en el último año por patología | clinical | yesno | derivable | 3 | — |
| `externalDevices` | Paciente con dispositivos externos | clinical | yesno | extractable | 2 | externalDevices.1→no |
| `complexChronic` | Paciente crónico complejo | clinical | yesno | derivable | 2 | complexChronic.1→no |
| `immunosuppressant` | Paciente con tratamiento inmunosupresor/inmunomodulador | clinical | yesno | derivable | 2 | immunosuppressant.1→no |
| `multimorbidity` | Pluripatología/comorbilidades | clinical | yesno | derivable | 3 | multimorbidity.1→no |
| `regimenChanges` | Cambios en el régimen regular de la medicación dispensada | treatment | yesno | extractable | 2 | — |
| `regimenComplexity` | Complejidad del régimen farmacológico | treatment | yesno | extractable | 2 | regimenComplexity.1→no |
| `dispensingConditions` | Condiciones de dispensación | treatment | yesno | derivable | 0 | — |
| `highRiskMeds` | Medicamentos de alto riesgo en neonatos y pediatría y/o de estrecho margen terapéutico y/o altamente tóxicos | treatment | yesno | manual | 1 | highRiskMeds.1→no |
| `domicileHandling` | Necesidad de manipular la medicación en el domicilio | treatment | yesno | extractable | 2 | domicileHandling.1→no |
| `hazardousMeds` | Paciente en tratamiento con medicamentos peligrosos | treatment | yesno | manual | 1 | hazardousMeds.1→no |
| `polypharmacy` | Polimedicación | treatment | yesno | derivable | 2 | polypharmacy.2→review |
| `adherenceSuspicion` | Sospecha o falta de adherencia | treatment | yesno | extractable | 2 | adherenceSuspicion.1→no, adherenceSuspicion.2→review |
| `adverseEffects` | Sospecha o evidencia de efectos adversos | treatment | yesno | extractable | 2 | — |
| `schoolMedication` | Administración de medicación en horario escolar | social | yesno | extractable | 2 | schoolMedication.1→no |
| `languageBarrier` | Barrera idiomática y/o analfabetismo | social | yesno | extractable | 2 | languageBarrier.1→no |
| `familyEnvironment` | Entorno familiar y situación socioeconómica del paciente | social | yesno | manual | 1 | familyEnvironment.1→no |
| `largeFamily` | Familia numerosa | social | yesno | extractable | 2 | largeFamily.1→no |

## Oncohematología

Adaptador `cmo-oncohematologia` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `age` | Edad | bloque 1 | number | extractable | 1 | — |
| `weightLoss` | Riesgo nutricional / pérdida de peso | bloque 1 | object | derivable | 0 | — |
| `pregnancy` | Embarazo | bloque 1 | yesno | extractable | 2 | pregnancy.2→no |
| `unhealthyHabits` | Hábitos de vida no saludables | bloque 2 | yesno | extractable | 4 | unhealthyHabits.1→review |
| `communicationBarriers` | Barreras culturales o de comunicación | bloque 2 | yesno | extractable | 2 | communicationBarriers.1→no |
| `psychiatricHistory` | Antecedentes psiquiátricos | bloque 2 | yesno | extractable | 2 | psychiatricHistory.1→no, psychiatricHistory.2→review |
| `psychologicalDistress` | Ansiedad, depresión o malestar psicológico | bloque 2 | object | derivable | 0 | — |
| `pfeiffer` | Deterioro cognitivo – Pfeiffer | bloque 2 | object | derivable | 0 | — |
| `ecog` | Dependencia funcional – ECOG | bloque 2 | number | extractable | 1 | — |
| `socialSupport` | Soporte social y condiciones socioeconómicas | bloque 2 | yesno | manual | 2 | socialSupport.1→no |
| `comorbidities` | Pluripatología / comorbilidades | bloque 3 | number | derivable | 2 | — |
| `doseAdjustment` | Parámetros que repercuten en ajuste de dosis | bloque 3 | yesno | extractable | 3 | doseAdjustment.2→review |
| `pain` | Mal control del dolor | bloque 3 | yesno | extractable | 3 | pain.1→no |
| `acuteCare` | Hospitalización / urgencias | bloque 3 | yesno | derivable | 2 | — |
| `dysphagia` | Dificultad de deglución | bloque 3 | yesno | extractable | 1 | dysphagia.1→no |
| `treatmentSituation` | Línea / situación del tratamiento | bloque 3 | yesno | extractable | 2 | treatmentSituation.2→review |
| `polypharmacy` | Polimedicación | bloque 4 | number | derivable | 2 | polypharmacy.2→review |
| `routeChange` | Cambio de vía / forma / genérico / biosimilar | bloque 4 | yesno | manual | 1 | routeChange.1→no |
| `regimenModification` | Modificación del régimen regular | bloque 4 | yesno | derivable | 2 | — |
| `highRiskMedication` | Medicación de alto riesgo | bloque 4 | yesno | manual | 1 | highRiskMedication.1→no |
| `specialStorage` | Condiciones especiales de almacenamiento | bloque 4 | yesno | extractable | 2 | specialStorage.1→no |
| `complexRegimen` | Complejidad de la pauta | bloque 4 | yesno | extractable | 2 | — |
| `interactions` | Interacciones (valoración profesional) | bloque 4 | yesno | manual | 2 | — |
| `toxicity` | Toxicidad asociada | bloque 4 | number | derivable | 2 | — |
| `adherence` | Adherencia | bloque 4 | object | derivable | 0 | — |
| `specialTreatment` | Tratamiento en condiciones especiales | bloque 4 | object | derivable | 0 | — |

## Coagulopatías

Adaptador `cmo-coagulopatias` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `pathology` | Patología | clinical | choice | extractable | 4 | pathology.1→review, pathology.2→review, pathology.3→review |
| `age` | Edad | demographic | choice | extractable | 1 | — |
| `obesity` | Peso / obesidad | demographic | yesno | extractable | 4 | obesity.2→no |
| `inhibitors` | Inhibidores FVIII/FIX | clinical | yesno | extractable | 4 | inhibitors.1→no |
| `pain` | Dolor | clinical | choice | extractable | 6 | — |
| `joint_health` | Estado / salud articular | clinical | yesno | extractable | 4 | joint_health.1→no, joint_health.2→review |
| `bleed_severity` | Gravedad según tipo de hemorragia | clinical | choice | extractable | 3 | — |
| `hemophilia_severity` | Gravedad de hemofilia | clinical | choice | extractable | 2 | — |
| `vw_severity` | Gravedad de enfermedad de von Willebrand | clinical | choice | extractable | 1 | — |
| `bleeds` | Número de hemorragias | clinical | yesno | extractable | 3 | — |
| `comorbidities` | Comorbilidades relevantes | clinical | yesno | extractable | 3 | comorbidities.1→no |
| `degenerative_joint` | Patología articular degenerativa | clinical | yesno | extractable | 1 | degenerative_joint.1→no |
| `psychological` | Problemas psicológicos | clinical | yesno | extractable | 2 | psychological.1→no, psychological.2→review |
| `route` | Vía de administración | pharmacotherapeutic | choice | derivable | 3 | — |
| `regimen_changes` | Cambios desde última dispensación | pharmacotherapeutic | choice | extractable | 3 | — |
| `home_delivery` | Dispensación domiciliaria | pharmacotherapeutic | yesno | extractable | 2 | home_delivery.1→no |
| `prophylaxis` | Régimen profiláctico | pharmacotherapeutic | yesno | extractable | 3 | prophylaxis.1→review |
| `nonadherence` | Falta de adherencia | pharmacotherapeutic | yesno | extractable | 3 | nonadherence.1→no, nonadherence.2→review |
| `socioeconomic` | Entorno familiar / situación socioeconómica | social | yesno | extractable | 3 | socioeconomic.1→no |
| `lifestyle_intense` | Actividad física intensa | social | yesno | extractable | 2 | lifestyle_intense.1→no |
| `lifestyle_cv` | Factores de riesgo cardiovascular | social | yesno | extractable | 3 | lifestyle_cv.1→no, lifestyle_cv.2→review |
| `access` | Dificultades de acceso hospitalario | social | yesno | extractable | 2 | access.1→no |
| `knowledge` | Conocimiento limitado de la enfermedad | social | yesno | extractable | 2 | knowledge.1→no |
| `transition` | Transición pediátrico-adulto | social | yesno | extractable | 2 | transition.1→no |
| `quality_life` | Calidad de vida (variable adicional) | social | yesno | extractable | 3 | quality_life.1→no, quality_life.3→review |
| `advanced_therapy` | Terapia génica/avanzada | pharmacotherapeutic | yesno | extractable | 2 | advanced_therapy.1→review |

## VHB/VHD

Adaptador `cmo-vhb-vhd` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `patientType` | Tipo de paciente (VHB / VHB-VHD) | context | choice | extractable | 2 | patientType.2→review |
| `cirrosis` | cirrosis | severidad | yesno | extractable | 4 | cirrosis.1→no |
| `cirrosis_descompensada` | cirrosis_descompensada | severidad | yesno | extractable | 5 | cirrosis_descompensada.1→no, cirrosis_descompensada.2→review, cirrosis_descompensada.3→no, cirrosis_descompensada.4→review |
| `trasplante` | trasplante | severidad | yesno | extractable | 4 | trasplante.1→no, trasplante.4→no |
| `vih_coinfeccion` | vih_coinfeccion | comorbilidad | yesno | extractable | 4 | vih_coinfeccion.1→no, vih_coinfeccion.2→no |
| `insuficiencia_renal` | insuficiencia_renal | comorbilidad | yesno | extractable | 3 | insuficiencia_renal.1→no |
| `tratamiento_complejo` | tratamiento_complejo | farmacoterapia | yesno | derivable | 3 | tratamiento_complejo.1→review |
| `cambio_antiviral` | cambio_antiviral | farmacoterapia | yesno | extractable | 4 | cambio_antiviral.1→no |
| `polimedicacion` | polimedicacion | farmacoterapia | yesno | derivable | 2 | polimedicacion.2→review |
| `interacciones` | interacciones | farmacoterapia | yesno | manual | 2 | — |
| `adherencia_suboptima` | adherencia_suboptima | adherencia | yesno | extractable | 3 | adherencia_suboptima.1→no, adherencia_suboptima.2→review |
| `autoadministracion` | autoadministracion | adherencia | yesno | extractable | 2 | autoadministracion.1→no |
| `barreras_seguimiento` | barreras_seguimiento | contexto | yesno | extractable | 4 | barreras_seguimiento.1→no |

## Raras

Adaptador `cmo-raras` v1.0.0.

| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |
|---|---|---|---|---|---|---|
| `reproductive` | Situación reproductiva | demographic | choice | extractable | 5 | reproductive.2→review, reproductive.3→review |
| `age` | Edad | demographic | number | extractable | 2 | — |
| `severity` | Gravedad de la enfermedad | clinical | choice | extractable | 3 | severity.1→review, severity.2→review, severity.3→review |
| `progression` | Curso progresivo | clinical | choice | extractable | 4 | progression.2→review, progression.3→review |
| `crises` | Crisis agudas / descompensaciones | clinical | choice | extractable | 3 | crises.3→no |
| `psychiatric` | Comorbilidades psiquiátricas | clinical | choice | extractable | 2 | psychiatric.2→review |
| `nonPsychiatric` | Comorbilidades no psiquiátricas | clinical | choice | extractable | 2 | nonPsychiatric.2→review |
| `careComplexity` | Complejidad asistencial | clinical | choice | extractable | 4 | careComplexity.2→review, careComplexity.3→review |
| `modifyingTreatment` | Tratamiento modificador para la enfermedad rara | pharmacotherapeutic | choice | extractable | 2 | modifyingTreatment.2→review |
| `therapeuticComplexity` | Complejidad terapéutica | pharmacotherapeutic | choice | derivable | 3 | therapeuticComplexity.1→review, therapeuticComplexity.3→review |
| `interactions` | Interacciones farmacológicas | pharmacotherapeutic | choice | manual | 3 | — |
| `adverseEffects` | Efectos adversos | pharmacotherapeutic | choice | extractable | 4 | — |
| `adherence` | Adherencia | pharmacotherapeutic | choice | extractable | 4 | adherence.1→review, adherence.2→review, adherence.3→review |
| `dependency` | Dependencia funcional | social | choice | extractable | 4 | dependency.1→review, dependency.2→review, dependency.3→review |
| `qualityOfLife` | Calidad de vida | social | choice | extractable | 4 | qualityOfLife.2→review, qualityOfLife.3→review |
| `training` | Formación del paciente/cuidador | social | choice | extractable | 3 | training.1→no |
| `socioeconomic` | Nivel socioeconómico | social | choice | extractable | 3 | socioeconomic.2→review |
| `digitalSkills` | Competencias digitales (variable informativa) | social | choice | extractable | 2 | digitalSkills.2→review |
