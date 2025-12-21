/**
 * Detailed prediction view for doctors with SHAP visualizations
 * Disease-specific indicators and explainability
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { predictionAPI } from '../services/api';
import toast from 'react-hot-toast';
import {
  Container,
  Box,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  Chip,
  Divider,
  LinearProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  ArrowBack,
  Assessment,
  Person,
  CalendarToday,
  TrendingUp,
  Warning,
  CheckCircle,
  ExpandMore,
  ExpandLess,
  Save,
  Error,
  Info,
} from '@mui/icons-material';

// Helper function to get disease-specific indicator information
const getIndicatorInfo = (key, value, diseaseType) => {
  // Heart Disease uses user profile data
  if (diseaseType === 'heart_disease') {
    const heartIndicators = {
      BMI: { name: 'Body Mass Index (BMI)', unit: 'kg/m²', riskThreshold: 25, riskDirection: 'above' },
      Smoking: { name: 'Smoking Status (100+ cigarettes)', unit: '', riskValue: 1 },
      AlcoholDrinking: { name: 'Heavy Alcohol Drinking', unit: '', riskValue: 1 },
      Stroke: { name: 'Previous Stroke History', unit: '', riskValue: 1 },
      PhysicalHealth: { name: 'Poor Physical Health Days (past 30)', unit: 'days', riskThreshold: 5, riskDirection: 'above' },
      MentalHealth: { name: 'Poor Mental Health Days (past 30)', unit: 'days', riskThreshold: 5, riskDirection: 'above' },
      DiffWalking: { name: 'Difficulty Walking/Climbing Stairs', unit: '', riskValue: 1 },
      Sex: { name: 'Biological Sex', unit: '', riskValue: null },
      AgeCategory: { name: 'Age Category', unit: '', riskValue: null },
      Race: { name: 'Race/Ethnicity', unit: '', riskValue: null },
      Diabetic: { name: 'Diabetes Diagnosis', unit: '', riskValue: 1 },
      PhysicalActivity: { name: 'Physical Activity (past 30 days)', unit: '', riskValue: 0, inverted: true }, // 0 = risk
      GenHealth: { name: 'Overall Health Rating', unit: '', riskValues: ['Poor', 'Fair'] },
      SleepTime: { name: 'Average Sleep Hours', unit: 'hours', riskThreshold: 7, riskDirection: 'below' },
      Asthma: { name: 'Asthma Diagnosis', unit: '', riskValue: 1 },
      KidneyDisease: { name: 'Kidney Disease Diagnosis', unit: '', riskValue: 1 },
      SkinCancer: { name: 'Skin Cancer Diagnosis', unit: '', riskValue: 1 },
    };

    const info = heartIndicators[key] || { name: key, unit: '' };

    // Determine display value and status
    let displayValue;
    let status = 'Normal';
    let statusColor = 'success';
    let description = '';

    // Handle numeric values
    if (typeof value === 'number' && !Number.isInteger(value)) {
      displayValue = `${value.toFixed(1)} ${info.unit}`.trim();

      // Check risk thresholds for numeric values
      if (info.riskThreshold !== undefined) {
        if (info.riskDirection === 'above' && value > info.riskThreshold) {
          status = 'Risk Factor';
          statusColor = 'error';
        } else if (info.riskDirection === 'below' && value < info.riskThreshold) {
          status = 'Risk Factor';
          statusColor = 'error';
        }
      }
    }
    // Handle binary/boolean values (0/1 or true/false)
    else if (value === 0 || value === 1 || typeof value === 'boolean') {
      const boolValue = value === 1 || value === true;

      if (info.inverted) {
        // PhysicalActivity: 1 = good, 0 = risk
        displayValue = boolValue ? 'Yes (Protective)' : 'No (Risk Factor)';
        if (!boolValue) {
          status = 'Risk Factor';
          statusColor = 'error';
        }
      } else if (info.riskValue !== undefined && info.riskValue !== null) {
        // Most binary indicators: 1 = risk, 0 = good
        displayValue = boolValue ? 'Yes' : 'No';
        if (boolValue && info.riskValue === 1) {
          status = 'Risk Factor';
          statusColor = 'error';
        }
      } else {
        displayValue = boolValue ? 'Yes' : 'No';
      }
    }
    // Handle categorical values
    else if (typeof value === 'string') {
      displayValue = value;

      // Check if it's a risk value
      if (info.riskValues && info.riskValues.includes(value)) {
        status = 'Risk Factor';
        statusColor = 'error';
      }
    }
    else {
      displayValue = String(value);
    }

    // Add descriptions for key risk factors
    if (status === 'Risk Factor') {
      if (key === 'BMI') description = 'Overweight/Obese range';
      else if (key === 'Smoking') description = 'Major cardiovascular risk factor';
      else if (key === 'AlcoholDrinking') description = 'Increases heart disease risk';
      else if (key === 'Stroke') description = 'Previous stroke indicates high vascular risk';
      else if (key === 'Diabetic') description = 'Diabetes significantly increases heart disease risk';
      else if (key === 'PhysicalActivity' && value === 0) description = 'Lack of exercise increases risk';
      else if (key === 'DiffWalking') description = 'May indicate cardiovascular impairment';
    }

    return {
      name: info.name,
      displayValue,
      status,
      statusColor,
      description
    };
  }

  // Diabetes uses blood test + profile data
  if (diseaseType === 'diabetes') {
    const diabetesIndicators = {
      age: { name: 'Age', unit: 'years', min: 0, max: 120 },
      bmi: { name: 'Body Mass Index', unit: 'kg/m²', min: 18.5, max: 24.9 },
      glucose_fasting: { name: 'Fasting Glucose', unit: 'mg/dL', min: 70, max: 100 },
      glucose_postprandial: { name: 'Post-meal Glucose', unit: 'mg/dL', min: 0, max: 140 },
      hba1c: { name: 'HbA1c (Glycated Hemoglobin)', unit: '%', min: 4.0, max: 5.6 },
      insulin_level: { name: 'Insulin Level', unit: 'µU/mL', min: 2.6, max: 24.9 },
      cholesterol_total: { name: 'Total Cholesterol', unit: 'mg/dL', min: 125, max: 200 },
      hdl_cholesterol: { name: 'HDL Cholesterol (Good)', unit: 'mg/dL', min: 40, max: 60 },
      ldl_cholesterol: { name: 'LDL Cholesterol (Bad)', unit: 'mg/dL', min: 0, max: 100 },
      triglycerides: { name: 'Triglycerides', unit: 'mg/dL', min: 0, max: 150 },
      systolic_bp: { name: 'Systolic Blood Pressure', unit: 'mmHg', min: 90, max: 120 },
      diastolic_bp: { name: 'Diastolic Blood Pressure', unit: 'mmHg', min: 60, max: 80 },
    };

    const info = diabetesIndicators[key] || { name: key, unit: '', min: 0, max: 100 };
    const isAbnormal = value < info.min || value > info.max;

    return {
      name: info.name,
      displayValue: `${typeof value === 'number' ? value.toFixed(2) : value} ${info.unit}`,
      status: isAbnormal ? 'Abnormal' : 'Normal',
      statusColor: isAbnormal ? 'error' : 'success'
    };
  }

  // CKD uses blood test data
  if (diseaseType === 'ckd') {
    const ckdIndicators = {
      hemo: { name: 'Hemoglobin', unit: 'g/dL', min: 13, max: 17 },
      pcv: { name: 'Packed Cell Volume', unit: '%', min: 38, max: 50 },
      sg: { name: 'Specific Gravity', unit: '', min: 1.015, max: 1.025 },
      gfr: { name: 'GFR (Glomerular Filtration Rate)', unit: 'mL/min', min: 90, max: 120 },
      rbcc: { name: 'RBC Count', unit: 'millions/cmm', min: 4.5, max: 6.0 },
      al: { name: 'Albumin', unit: 'g/dL', min: 0, max: 1 },
      dm: { name: 'Diabetes Mellitus', unit: '', min: 0, max: 0 },
      htn: { name: 'Hypertension', unit: '', min: 0, max: 0 },
      sod: { name: 'Sodium', unit: 'mEq/L', min: 135, max: 145 },
      bp: { name: 'Blood Pressure', unit: 'mmHg', min: 110, max: 130 },
      sc: { name: 'Serum Creatinine', unit: 'mg/dL', min: 0.6, max: 1.3 },
    };

    const info = ckdIndicators[key] || { name: key, unit: '', min: 0, max: 100 };
    const isAbnormal = value < info.min || value > info.max;

    return {
      name: info.name,
      displayValue: `${typeof value === 'number' ? value.toFixed(2) : value} ${info.unit}`,
      status: isAbnormal ? 'Abnormal' : 'Normal',
      statusColor: isAbnormal ? 'error' : 'success'
    };
  }

  // Default fallback
  return {
    name: key,
    displayValue: value.toString(),
    status: 'Unknown',
    statusColor: 'default'
  };
};

const PredictionDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);

  const [indicatorsOpen, setIndicatorsOpen] = useState(true);
  const [shapOpen, setShapOpen] = useState(true);

  const [clinicalNotes, setClinicalNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    loadPrediction();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (prediction) {
      setClinicalNotes(prediction.doctor_notes || '');
    }
  }, [prediction]);

  const loadPrediction = async () => {
    try {
      const response = await predictionAPI.get(id);
      console.log('Prediction details:', response.data);
      setPrediction(response.data);
    } catch (error) {
      console.error('Load prediction error:', error);
      toast.error('Failed to load prediction details');
    } finally {
      setLoading(false);
    }
  };

  const saveClinicalNotes = async () => {
    setSavingNotes(true);
    try {
      const response = await predictionAPI.updateClinicalNotes(id, {
        doctor_notes: clinicalNotes,
        reviewed: true
      });

      setPrediction(response.data.prediction);
      toast.success('Clinical notes saved successfully');
    } catch (error) {
      console.error('Save notes error:', error);
      toast.error('Failed to save clinical notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const getRiskColor = (riskLevel) => {
    const colors = {
      low: 'success',
      medium: 'warning',
      high: 'error',
      critical: 'error',
    };
    return colors[riskLevel] || 'default';
  };

  const getRiskIcon = (riskLevel) => {
    if (riskLevel === 'low') return <CheckCircle />;
    if (riskLevel === 'medium') return <Warning />;
    if (riskLevel === 'high') return <Error />;
    if (riskLevel === 'critical') return <Error />;
    return <Info />;
  };

  if (loading) {
    return (
      <Container>
        <Box sx={{ py: 4 }}>
          <LinearProgress />
          <Typography variant="body2" sx={{ mt: 2, textAlign: 'center' }}>
            Loading prediction details...
          </Typography>
        </Box>
      </Container>
    );
  }

  if (!prediction) {
    return (
      <Container>
        <Box sx={{ py: 4 }}>
          <Alert severity="error">Prediction not found</Alert>
          <Button
            startIcon={<ArrowBack />}
            onClick={() => navigate('/doctor/dashboard')}
            sx={{ mt: 2 }}
          >
            Back to Dashboard
          </Button>
        </Box>
      </Container>
    );
  }

  // Calculate DISEASE RISK percentage
  let riskPercentage = 0;
  if (prediction.prediction_result === 'positive') {
    riskPercentage = prediction.confidence_score * 100;
  } else {
    riskPercentage = (1 - prediction.confidence_score) * 100;
  }

  return (
    <Container maxWidth="xl">
      <Box sx={{ py: 4 }}>
        {/* Header */}
        <Box sx={{ mb: 4 }}>
          <Button
            startIcon={<ArrowBack />}
            onClick={() => navigate('/doctor/dashboard')}
            sx={{ mb: 2 }}
          >
            Back to Dashboard
          </Button>

          <Typography variant="h4" gutterBottom sx={{ fontWeight: 600 }}>
            {prediction.disease_type.replace('_', ' ').toUpperCase()} Prediction Analysis
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Detailed analysis with AI explainability
          </Typography>
        </Box>

        <Grid container spacing={3}>
          {/* Left Column */}
          <Grid item xs={12} md={4}>
            {/* Patient Info */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Person sx={{ mr: 1, color: 'primary.main' }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Patient Information
                  </Typography>
                </Box>
                <Divider sx={{ mb: 2 }} />

                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Patient Name
                </Typography>
                <Typography variant="body1" fontWeight="bold" sx={{ mb: 2 }}>
                  {prediction.patient_name || 'Unknown Patient'}
                </Typography>

                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Prediction Date
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <CalendarToday sx={{ fontSize: 16, mr: 1 }} />
                  <Typography variant="body1">
                    {new Date(prediction.created_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </Typography>
                </Box>

                {prediction.blood_report && (
                  <>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Report ID
                    </Typography>
                    <Typography variant="body2" sx={{ mb: 2, fontFamily: 'monospace' }}>
                      {prediction.blood_report.substring(0, 8)}...
                    </Typography>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Prediction Result */}
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Assessment sx={{ mr: 1, color: 'primary.main' }} />
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    Prediction Result
                  </Typography>
                </Box>
                <Divider sx={{ mb: 3 }} />

                <Box sx={{ textAlign: 'center', mb: 3 }}>
                  <Typography variant="h2" color="primary" sx={{ mb: 1, fontWeight: 700 }}>
                    {riskPercentage.toFixed(1)}%
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Disease Risk Probability
                  </Typography>
                </Box>

                <Chip
                  icon={getRiskIcon(prediction.risk_level)}
                  label={`${prediction.risk_level.toUpperCase()} RISK`}
                  color={getRiskColor(prediction.risk_level)}
                  sx={{ width: '100%', py: 2, mb: 2, fontWeight: 600 }}
                />

                <Chip
                  label={prediction.prediction_result === 'positive'
                    ? `${prediction.disease_type.replace('_', ' ').toUpperCase()} DETECTED`
                    : `NO ${prediction.disease_type.replace('_', ' ').toUpperCase()}`}
                  color={prediction.prediction_result === 'positive' ? 'error' : 'success'}
                  variant="outlined"
                  sx={{ width: '100%', mb: 3, py: 1 }}
                />

                <Alert severity={getRiskColor(prediction.risk_level)}>
                  <Typography variant="body2" fontWeight="bold" gutterBottom>
                    Clinical Recommendation:
                  </Typography>
                  <Typography variant="body2">
                    {prediction.recommendation}
                  </Typography>
                </Alert>
              </CardContent>
            </Card>
          </Grid>

          {/* Right Column */}
          <Grid item xs={12} md={8}>
            {/* Indicators Section */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer'
                  }}
                  onClick={() => setIndicatorsOpen(!indicatorsOpen)}
                >
                  <Typography variant="h6" sx={{ fontWeight: 600 }}>
                    {prediction.disease_type === 'heart_disease' ? 'Patient Profile Data' : 'Blood Test Indicators'}
                  </Typography>
                  <IconButton size="small">
                    {indicatorsOpen ? <ExpandLess /> : <ExpandMore />}
                  </IconButton>
                </Box>

                <Collapse in={indicatorsOpen}>
                  <Divider sx={{ my: 2 }} />

                  {prediction.indicators && Object.keys(prediction.indicators).length > 0 ? (
                    <TableContainer>
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableCell><strong>Parameter</strong></TableCell>
                            <TableCell align="right"><strong>Value</strong></TableCell>
                            <TableCell align="center"><strong>Status</strong></TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {Object.entries(prediction.indicators).map(([key, value]) => {
                            const indicatorInfo = getIndicatorInfo(key, value, prediction.disease_type);

                            return (
                              <TableRow key={key} hover>
                                <TableCell>
                                  <Typography variant="body2" fontWeight={500}>
                                    {indicatorInfo.name}
                                  </Typography>
                                  {indicatorInfo.description && (
                                    <Typography variant="caption" color="text.secondary" display="block">
                                      {indicatorInfo.description}
                                    </Typography>
                                  )}
                                </TableCell>
                                <TableCell align="right">
                                  <Typography variant="body2" fontFamily="monospace">
                                    {indicatorInfo.displayValue}
                                  </Typography>
                                </TableCell>
                                <TableCell align="center">
                                  <Chip
                                    label={indicatorInfo.status}
                                    color={indicatorInfo.statusColor}
                                    size="small"
                                  />
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  ) : (
                    <Alert severity="info">
                      <Typography variant="body2">
                        No indicators available for this prediction.
                      </Typography>
                    </Alert>
                  )}
                </Collapse>
              </CardContent>
            </Card>

            {/* SHAP Visualizations */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer'
                  }}
                  onClick={() => setShapOpen(!shapOpen)}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <TrendingUp sx={{ mr: 1, color: 'primary.main' }} />
                    <Typography variant="h6" sx={{ fontWeight: 600 }}>
                      Model Explainability
                    </Typography>
                  </Box>
                  <IconButton size="small">
                    {shapOpen ? <ExpandLess /> : <ExpandMore />}
                  </IconButton>
                </Box>

                <Collapse in={shapOpen}>
                  <Divider sx={{ my: 2 }} />

                  {prediction.shap_chart_path ? (
                    <>
                      <Alert severity="info" sx={{ mb: 3 }}>
                        <Typography variant="body2">
                          {prediction.disease_type === 'heart_disease'
                            ? 'This chart shows the patient profile features that contributed to the prediction. K-Nearest Neighbors algorithm compares this profile with similar cases in the database.'
                            : 'SHAP (SHapley Additive exPlanations) values show how each indicator contributed to this prediction. Features in red push toward disease detection, while blue features push away from it.'}
                        </Typography>
                      </Alert>

                      <Box sx={{ mb: 3 }}>
                        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                          {prediction.disease_type === 'heart_disease' ? 'Feature Values' : 'Feature Impact (Waterfall)'}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                          {prediction.disease_type === 'heart_disease'
                            ? 'Patient health profile values used in prediction'
                            : 'Shows how each indicator influenced this specific prediction'}
                        </Typography>
                        <Box
                          component="img"
                          src={`http://localhost:8000/media/${prediction.shap_chart_path}`}
                          alt="Feature Analysis"
                          sx={{
                            width: '100%',
                            height: 'auto',
                            border: 1,
                            borderColor: 'divider',
                            borderRadius: 1,
                            bgcolor: 'white',
                            p: 1
                          }}
                          onError={(e) => {
                            console.error('Failed to load chart');
                            e.target.style.display = 'none';
                          }}
                        />
                      </Box>

                      {prediction.disease_type !== 'heart_disease' && (
                        <Box>
                          <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
                            Feature Importance Summary
                          </Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Overall importance of each blood indicator
                          </Typography>
                          <Box
                            component="img"
                            src={`http://localhost:8000/media/${prediction.shap_chart_path.replace('_waterfall', '_summary')}`}
                            alt="Feature Importance"
                            sx={{
                              width: '100%',
                              height: 'auto',
                              border: 1,
                              borderColor: 'divider',
                              borderRadius: 1,
                              bgcolor: 'white',
                              p: 1
                            }}
                            onError={(e) => {
                              console.log('Summary chart not available');
                              e.target.style.display = 'none';
                            }}
                          />
                        </Box>
                      )}
                    </>
                  ) : (
                    <Alert severity="info">
                      <Typography variant="body2">
                        Model explainability charts were not generated for this prediction.
                      </Typography>
                    </Alert>
                  )}
                </Collapse>
              </CardContent>
            </Card>

            {/* Clinical Notes */}
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                  Clinical Notes
                </Typography>
                <Divider sx={{ mb: 2 }} />

                <TextField
                  fullWidth
                  multiline
                  rows={6}
                  variant="outlined"
                  placeholder="Enter clinical observations, recommendations, follow-up notes, or treatment plans..."
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  sx={{ mb: 2 }}
                />

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="caption" color="text.secondary">
                    {clinicalNotes.length} characters
                  </Typography>

                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={() => setClinicalNotes(prediction.doctor_notes || '')}
                      disabled={savingNotes || clinicalNotes === (prediction.doctor_notes || '')}
                    >
                      Reset
                    </Button>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<Save />}
                      onClick={saveClinicalNotes}
                      disabled={savingNotes || clinicalNotes === (prediction.doctor_notes || '')}
                    >
                      {savingNotes ? 'Saving...' : 'Save Notes'}
                    </Button>
                  </Box>
                </Box>

                {prediction.reviewed_by_doctor && (
                  <Alert severity="success" sx={{ mt: 2 }}>
                    <Typography variant="body2">
                      ✓ Last reviewed by: {prediction.reviewed_by_name || 'Doctor'} on{' '}
                      {new Date(prediction.updated_at).toLocaleDateString()}
                    </Typography>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default PredictionDetailPage;