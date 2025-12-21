/**
 * Edit Profile page for patients - Complete with ALL Heart Disease indicators
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import toast from 'react-hot-toast';
import {
  Container,
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Grid,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Divider,
  Alert,
} from '@mui/material';
import { Save, ArrowBack } from '@mui/icons-material';

const EditProfilePage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',

    // Basic Health Info
    age: '',
    bmi: '',
    sex: 'Male',

    // Heart Disease Specific
    is_smoker: false,
    alcohol_drinking: false,
    previous_stroke: false,
    physical_health_days: '',
    mental_health_days: '',
    difficulty_walking: false,
    race: 'White',
    is_diabetic: false,
    physical_activity: true,
    overall_health: 'Good',
    sleep_hours: '',
    has_asthma: false,
    has_kidney_disease: false,
    has_skin_cancer: false,
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const response = await authAPI.getProfile();
      const data = response.data;

      setFormData({
        first_name: data.first_name || '',
        last_name: data.last_name || '',
        email: data.email || '',
        age: data.age || '',
        bmi: data.bmi || '',
        sex: data.sex || 'Male',
        is_smoker: data.is_smoker || false,
        alcohol_drinking: data.alcohol_drinking || false,
        previous_stroke: data.previous_stroke || false,
        physical_health_days: data.physical_health_days || '',
        mental_health_days: data.mental_health_days || '',
        difficulty_walking: data.difficulty_walking || false,
        race: data.race || 'White',
        is_diabetic: data.is_diabetic || false,
        physical_activity: data.physical_activity !== undefined ? data.physical_activity : true,
        overall_health: data.overall_health || 'Good',
        sleep_hours: data.sleep_hours || '',
        has_asthma: data.has_asthma || false,
        has_kidney_disease: data.has_kidney_disease || false,
        has_skin_cancer: data.has_skin_cancer || false,
      });
    } catch (error) {
      console.error('Load profile error:', error);
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      await authAPI.updateProfile(formData);
      toast.success('Profile updated successfully!');
      navigate('/patient/dashboard');
    } catch (error) {
      console.error('Update profile error:', error);
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Container>
        <Box sx={{ py: 4, textAlign: 'center' }}>
          <Typography>Loading profile...</Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ py: 4 }}>
        <Button
          startIcon={<ArrowBack />}
          onClick={() => navigate('/patient/dashboard')}
          sx={{ mb: 2 }}
        >
          Back to Dashboard
        </Button>

        <Typography variant="h4" gutterBottom sx={{ fontWeight: 600 }}>
          Edit Profile
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          Update your personal information and health data for accurate predictions
        </Typography>

        <Alert severity="info" sx={{ mb: 3 }}>
          <Typography variant="body2">
            <strong>Why we need this information:</strong> Your health data helps our AI models make more accurate predictions. All information is encrypted and stored securely on the blockchain.
          </Typography>
        </Alert>

        <Paper sx={{ p: 4 }}>
          <form onSubmit={handleSubmit}>
            {/* BASIC INFORMATION */}
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
              Basic Information
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="First Name"
                  name="first_name"
                  value={formData.first_name}
                  onChange={handleChange}
                  required
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Last Name"
                  name="last_name"
                  value={formData.last_name}
                  onChange={handleChange}
                  required
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Email"
                  name="email"
                  value={formData.email}
                  disabled
                  helperText="Email cannot be changed"
                />
              </Grid>
            </Grid>

            {/* DEMOGRAPHICS */}
            <Typography variant="h6" gutterBottom sx={{ mt: 4, fontWeight: 600 }}>
              Demographics
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={3}>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  label="Age"
                  name="age"
                  type="number"
                  value={formData.age}
                  onChange={handleChange}
                  inputProps={{ min: 0, max: 120 }}
                  required
                />
              </Grid>

              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  select
                  label="Biological Sex"
                  name="sex"
                  value={formData.sex}
                  onChange={handleChange}
                  required
                >
                  <MenuItem value="Male">Male</MenuItem>
                  <MenuItem value="Female">Female</MenuItem>
                </TextField>
              </Grid>

              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  select
                  label="Race/Ethnicity"
                  name="race"
                  value={formData.race}
                  onChange={handleChange}
                  required
                >
                  <MenuItem value="White">White</MenuItem>
                  <MenuItem value="Black">Black/African American</MenuItem>
                  <MenuItem value="Asian">Asian</MenuItem>
                  <MenuItem value="Hispanic">Hispanic/Latino</MenuItem>
                  <MenuItem value="Native American">Native American</MenuItem>
                  <MenuItem value="Pacific Islander">Pacific Islander</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </TextField>
              </Grid>
            </Grid>

            {/* PHYSICAL HEALTH */}
            <Typography variant="h6" gutterBottom sx={{ mt: 4, fontWeight: 600 }}>
              Physical Health
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Body Mass Index (BMI)"
                  name="bmi"
                  type="number"
                  value={formData.bmi}
                  onChange={handleChange}
                  inputProps={{ min: 10, max: 60, step: 0.1 }}
                  helperText="Calculate: weight(kg) / height(m)²"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Average Sleep (hours/night)"
                  name="sleep_hours"
                  type="number"
                  value={formData.sleep_hours}
                  onChange={handleChange}
                  inputProps={{ min: 0, max: 24, step: 0.5 }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Poor Physical Health Days"
                  name="physical_health_days"
                  type="number"
                  value={formData.physical_health_days}
                  onChange={handleChange}
                  inputProps={{ min: 0, max: 30 }}
                  helperText="In past 30 days"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Poor Mental Health Days"
                  name="mental_health_days"
                  type="number"
                  value={formData.mental_health_days}
                  onChange={handleChange}
                  inputProps={{ min: 0, max: 30 }}
                  helperText="In past 30 days"
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  fullWidth
                  select
                  label="Overall Health"
                  name="overall_health"
                  value={formData.overall_health}
                  onChange={handleChange}
                >
                  <MenuItem value="Excellent">Excellent</MenuItem>
                  <MenuItem value="Very Good">Very Good</MenuItem>
                  <MenuItem value="Good">Good</MenuItem>
                  <MenuItem value="Fair">Fair</MenuItem>
                  <MenuItem value="Poor">Poor</MenuItem>
                </TextField>
              </Grid>
            </Grid>

            {/* LIFESTYLE & HABITS */}
            <Typography variant="h6" gutterBottom sx={{ mt: 4, fontWeight: 600 }}>
              Lifestyle & Habits
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="is_smoker"
                      checked={formData.is_smoker}
                      onChange={handleChange}
                    />
                  }
                  label="Have you smoked 100+ cigarettes in your life?"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="alcohol_drinking"
                      checked={formData.alcohol_drinking}
                      onChange={handleChange}
                    />
                  }
                  label="Heavy alcohol consumption?"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="physical_activity"
                      checked={formData.physical_activity}
                      onChange={handleChange}
                    />
                  }
                  label="Regular physical activity in past 30 days?"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="difficulty_walking"
                      checked={formData.difficulty_walking}
                      onChange={handleChange}
                    />
                  }
                  label="Difficulty walking or climbing stairs?"
                />
              </Grid>
            </Grid>

            {/* MEDICAL HISTORY */}
            <Typography variant="h6" gutterBottom sx={{ mt: 4, fontWeight: 600 }}>
              Medical History
            </Typography>
            <Divider sx={{ mb: 3 }} />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="is_diabetic"
                      checked={formData.is_diabetic}
                      onChange={handleChange}
                    />
                  }
                  label="Diagnosed with diabetes?"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="previous_stroke"
                      checked={formData.previous_stroke}
                      onChange={handleChange}
                    />
                  }
                  label="Ever had a stroke?"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="has_asthma"
                      checked={formData.has_asthma}
                      onChange={handleChange}
                    />
                  }
                  label="Diagnosed with asthma?"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="has_kidney_disease"
                      checked={formData.has_kidney_disease}
                      onChange={handleChange}
                    />
                  }
                  label="Diagnosed with kidney disease?"
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <FormControlLabel
                  control={
                    <Checkbox
                      name="has_skin_cancer"
                      checked={formData.has_skin_cancer}
                      onChange={handleChange}
                    />
                  }
                  label="Diagnosed with skin cancer?"
                />
              </Grid>
            </Grid>

            {/* SUBMIT BUTTONS */}
            <Box sx={{ mt: 4, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
              <Button
                variant="outlined"
                onClick={() => navigate('/patient/dashboard')}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                startIcon={<Save />}
                disabled={saving}
                sx={{ minWidth: 150 }}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </Box>
          </form>
        </Paper>
      </Box>
    </Container>
  );
};

export default EditProfilePage;