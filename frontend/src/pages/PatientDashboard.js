/**
 * Patient Dashboard - Complete with all features
 * - Sidebar navigation (handled by layout)
 * - Processing indicator
 * - 0% before upload
 * - Risk legend
 * - View/Delete buttons
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { reportAPI, predictionAPI } from '../services/api';
import toast from 'react-hot-toast';
import {
  Container,
  Box,
  Paper,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  LinearProgress,
  Chip,
  Alert,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import {
  CloudUpload,
  Assessment,
  Favorite,
  Warning,
  CheckCircle,
  Visibility,
  Delete,
  Error,
  Info,
} from '@mui/icons-material';

const PatientDashboard = () => {
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [processingStage, setProcessingStage] = useState('');
  const [deletingReport, setDeletingReport] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    console.log('Loading data...');
    try {
      const [reportsRes, predictionsRes] = await Promise.all([
        reportAPI.list(),
        predictionAPI.list(),
      ]);

      const reportsData = reportsRes.data.results || reportsRes.data || [];
      const predictionsData = predictionsRes.data.results || predictionsRes.data || [];

      setReports(Array.isArray(reportsData) ? reportsData : []);
      setPredictions(Array.isArray(predictionsData) ? predictionsData : []);

    } catch (error) {
      console.error('Load data error:', error);
      toast.error('Failed to load data');
      setReports([]);
      setPredictions([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB');
      return;
    }

    setUploadingFile(true);
    setProcessingStage('Uploading file...');

    const formData = new FormData();
    formData.append('report_file', file);
    formData.append('report_type', 'comprehensive');

    try {
      setProcessingStage('Processing blood report...');
      const response = await reportAPI.upload(formData);

      setProcessingStage('Extracting indicators...');

      await new Promise(resolve => setTimeout(resolve, 500)); // Brief delay for UI

      if (response.data.success || response.status === 201) {
        setProcessingStage('Generating predictions...');
        toast.success(response.data.message || 'Blood report uploaded successfully!');
        await loadData();
        setProcessingStage('');
      } else {
        toast.error('Upload completed but with warnings');
      }

    } catch (error) {
      console.error('Upload error:', error);
      const errorMsg = error.response?.data?.error ||
                      error.response?.data?.message ||
                      'Failed to upload report';
      toast.error(errorMsg);
    } finally {
      setUploadingFile(false);
      setProcessingStage('');
      event.target.value = '';
    }
  };

  const handleViewReport = (reportId) => {
    // Navigate to report detail page
    toast.info('Report detail view coming soon');
  };

  const handleDeleteReport = async (reportId) => {
    if (!window.confirm('Are you sure you want to delete this report? This action cannot be undone.')) {
      return;
    }

    setDeletingReport(reportId);

    try {
      await reportAPI.delete(reportId);
      toast.success('Report deleted successfully');
      loadData();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete report');
    } finally {
      setDeletingReport(null);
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

  // Get latest predictions for each disease
  const ckdPrediction = Array.isArray(predictions)
    ? predictions.find((p) => p.disease_type === 'ckd')
    : null;

  const diabetesPrediction = Array.isArray(predictions)
    ? predictions.find((p) => p.disease_type === 'diabetes')
    : null;

  const heartPrediction = Array.isArray(predictions)
    ? predictions.find((p) => p.disease_type === 'heart_disease')
    : null;

  const renderDiseaseCard = (title, icon, prediction, color = 'primary') => {
  const hasData = prediction && prediction.confidence_score;

  // Calculate DISEASE RISK percentage (not confidence)
  let riskPercentage = 0;
  if (hasData) {
    if (prediction.prediction_result === 'positive') {
      // Positive result = disease detected
      riskPercentage = prediction.confidence_score * 100;
    } else {
      // Negative result = no disease detected
      // Risk is the inverse of confidence
      riskPercentage = (1 - prediction.confidence_score) * 100;
    }
  }

  return (
    <Card
      sx={{
        height: '100%',
        borderLeft: 6,
        borderColor: hasData
          ? `${getRiskColor(prediction.risk_level)}.main`
          : 'grey.300',
      }}
    >
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
          {icon}
          <Typography variant="h6" sx={{ ml: 1 }}>
            {title}
          </Typography>
        </Box>

        {hasData ? (
          <>
            <Box sx={{ textAlign: 'center', my: 3 }}>
              <Typography variant="h2" color="primary" sx={{ fontWeight: 700 }}>
                {riskPercentage.toFixed(0)}%
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Disease Risk
              </Typography>
            </Box>

            <Chip
              icon={getRiskIcon(prediction.risk_level)}
              label={prediction.risk_level.toUpperCase()}
              color={getRiskColor(prediction.risk_level)}
              sx={{ width: '100%', py: 2, mb: 2, fontWeight: 600 }}
            />

            <Alert severity={getRiskColor(prediction.risk_level)} sx={{ fontSize: '0.85rem' }}>
              {prediction.recommendation}
            </Alert>
          </>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography variant="h2" color="text.disabled" sx={{ fontWeight: 700 }}>
              0%
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              No assessment available
            </Typography>
            <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 1 }}>
              Upload a blood report to get predictions
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

  if (loading) {
    return (
      <Container>
        <Box sx={{ py: 4 }}>
          <LinearProgress />
          <Typography variant="body2" sx={{ mt: 2, textAlign: 'center' }}>
            Loading your dashboard...
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box sx={{ py: 4 }}>
        {/* Header - No buttons, they're in sidebar */}
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" gutterBottom sx={{ fontWeight: 600 }}>
            Your Health Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Upload your blood report for AI-powered disease risk assessment
          </Typography>
        </Box>

        {/* Upload Section */}
        <Paper sx={{ p: 3, mb: 4, textAlign: 'center' }}>
          <CloudUpload sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
          <Typography variant="h6" gutterBottom>
            Upload Blood Report
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Upload your blood test report for AI analysis
          </Typography>
          <Button
            variant="contained"
            component="label"
            disabled={uploadingFile}
            startIcon={uploadingFile ? null : <CloudUpload />}
            sx={{ minWidth: 200 }}
          >
            {uploadingFile ? 'Uploading...' : 'Choose File'}
            <input
              type="file"
              hidden
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileUpload}
            />
          </Button>
          <Typography variant="caption" display="block" sx={{ mt: 1 }}>
            Accepted formats: PDF, JPG, PNG (Max 10MB)
          </Typography>

          {/* Processing Indicator */}
          {uploadingFile && (
            <Box sx={{ mt: 3 }}>
              <LinearProgress sx={{ mb: 1 }} />
              <Typography variant="body2" color="primary" sx={{ fontWeight: 500 }}>
                {processingStage}
              </Typography>
            </Box>
          )}
        </Paper>

        {/* Prediction Cards */}
        <Typography variant="h5" gutterBottom sx={{ mb: 3, fontWeight: 600 }}>
          Your Health Assessment
        </Typography>

        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            {renderDiseaseCard(
              'Chronic Kidney Disease',
              <Assessment sx={{ color: 'primary.main' }} />,
              ckdPrediction
            )}
          </Grid>

          <Grid item xs={12} md={4}>
            {renderDiseaseCard(
              'Diabetes',
              <Favorite sx={{ color: diabetesPrediction ? 'error.main' : 'grey.500' }} />,
              diabetesPrediction,
              'error'
            )}
          </Grid>

          <Grid item xs={12} md={4}>
            {renderDiseaseCard(
              'Heart Disease',
              <Favorite sx={{ color: heartPrediction ? 'error.main' : 'grey.500' }} />,
              heartPrediction,
              'error'
            )}
          </Grid>
        </Grid>

        {/* Risk Level Legend */}
        <Paper sx={{ p: 3, mb: 4, backgroundColor: '#f5f5f5' }}>
          <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
            Understanding Risk Levels
          </Typography>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <CheckCircle sx={{ color: '#4caf50', mr: 1 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#4caf50' }}>
                  Low Risk (0-40%)
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                No significant risk detected. Continue regular health checkups.
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Warning sx={{ color: '#ff9800', mr: 1 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#ff9800' }}>
                  Medium Risk (40-60%)
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Moderate risk. Consult your doctor within 1-2 months.
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Error sx={{ color: '#ff5722', mr: 1 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#ff5722' }}>
                  High Risk (60-80%)
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Significant risk. Contact your doctor within 1-2 weeks.
              </Typography>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Error sx={{ color: '#f44336', mr: 1 }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#f44336' }}>
                  Critical Risk (80-100%)
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Urgent. Seek medical attention within 24-48 hours.
              </Typography>
            </Grid>
          </Grid>

          <Alert severity="warning" sx={{ mt: 3 }}>
            <Typography variant="body2">
              <strong>Disclaimer:</strong> These AI predictions are for screening purposes only and should NOT replace professional medical diagnosis. Always consult with qualified healthcare providers.
            </Typography>
          </Alert>
        </Paper>

        {/* Recent Reports with View/Delete */}
        <Box>
          <Typography variant="h5" gutterBottom sx={{ fontWeight: 600 }}>
            Recent Reports
          </Typography>

          {Array.isArray(reports) && reports.length > 0 ? (
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><strong>Report ID</strong></TableCell>
                    <TableCell><strong>Upload Date</strong></TableCell>
                    <TableCell><strong>Status</strong></TableCell>
                    <TableCell align="center"><strong>Actions</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {reports.slice(0, 10).map((report) => (
                    <TableRow key={report.id} hover>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                          {report.id.substring(0, 8)}...
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {new Date(report.upload_date).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={report.status}
                          size="small"
                          color={report.status === 'completed' ? 'success' : 'default'}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => handleViewReport(report.id)}
                          title="View Report"
                        >
                          <Visibility />
                        </IconButton>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDeleteReport(report.id)}
                          disabled={deletingReport === report.id}
                          title="Delete Report"
                        >
                          <Delete />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Paper sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No reports uploaded yet
              </Typography>
            </Paper>
          )}
        </Box>
      </Box>
    </Container>
  );
};

export default PatientDashboard;