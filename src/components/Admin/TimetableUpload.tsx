import React, { useState } from 'react';
import { Upload, FileText, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

export function TimetableUpload() {
  const [file, setFile] = useState<File | null>(null);
  const [cohortName, setCohortName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && (selectedFile.type === 'application/pdf' || selectedFile.type === 'application/json' || selectedFile.name.endsWith('.json'))) {
      setFile(selectedFile);
      setUploadResult(null);
    } else {
      toast({
        title: "Invalid File",
        description: "Please select a JSON or PDF file.",
        variant: "destructive"
      });
    }
  };

  const handleUpload = async () => {
    const isJSON = file?.type === 'application/json' || file?.name.endsWith('.json');
    
    if (!file) {
      toast({
        title: "Missing File",
        description: "Please select a file to upload.",
        variant: "destructive"
      });
      return;
    }

    if (!isJSON && !cohortName.trim()) {
      toast({
        title: "Missing Cohort Name",
        description: "PDF uploads require a cohort name. JSON files contain cohort names.",
        variant: "destructive"
      });
      return;
    }

    setIsUploading(true);

    try {
      // Create FormData for the file upload
      const formData = new FormData();
      formData.append('file', file);
      formData.append('cohortName', cohortName.trim());

      // Call the edge function to process the timetable
      const { data, error } = await supabase.functions.invoke('parse-timetable', {
        body: formData
      });

      if (error) throw error;

      setUploadResult(data);
      
      toast({
        title: "Timetable Processed",
        description: `Successfully imported ${data.lessons} lessons for ${cohortName}`,
      });

      // Reset form
      setFile(null);
      setCohortName('');
      // Reset file input
      const fileInput = document.getElementById('timetable-file') as HTMLInputElement;
      if (fileInput) fileInput.value = '';

    } catch (error: any) {
      console.error('Error uploading timetable:', error);
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to process timetable. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <FileText className="w-5 h-5 mr-2 text-primary" />
          Timetable Upload
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cohort-name">Cohort Name (for PDF uploads)</Label>
            <Input
              id="cohort-name"
              placeholder="e.g., 25BsBA, 24SET (ignored for JSON files)"
              value={cohortName}
              onChange={(e) => setCohortName(e.target.value)}
              disabled={isUploading}
            />
            <p className="text-xs text-muted-foreground">
              JSON files contain cohort names and ignore this field
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="timetable-file">Timetable File (JSON or PDF)</Label>
            <Input
              id="timetable-file"
              type="file"
              accept=".json,.pdf"
              onChange={handleFileChange}
              disabled={isUploading}
            />
            {file && (
              <p className="text-sm text-muted-foreground">
                Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
              </p>
            )}
          </div>

          <Button 
            onClick={handleUpload}
            disabled={!file || isUploading}
            className="w-full"
          >
            {isUploading ? (
              <>
                <Clock className="w-4 h-4 mr-2 animate-spin" />
                Processing Timetable...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Upload & Process Timetable
              </>
            )}
          </Button>
        </div>

        {uploadResult && (
          <Card className={uploadResult.success ? "bg-success/5 border-success/20" : "bg-destructive/5 border-destructive/20"}>
            <CardContent className="pt-4">
              <div className="flex items-center space-x-2">
                {uploadResult.success ? (
                  <CheckCircle className="w-5 h-5 text-success" />
                 ) : (
                   <AlertCircle className="w-5 h-5 text-destructive" />
                 )}
                 <div className="flex-1">
                   <p className="font-medium">
                     {uploadResult.success ? 'Success!' : 'Failed'}
                   </p>
                   <p className="text-sm text-muted-foreground">
                     {uploadResult.message}
                   </p>
                   {uploadResult.cohorts && uploadResult.cohorts.length > 0 && (
                     <p className="text-xs text-muted-foreground mt-1">
                       Cohorts: {uploadResult.cohorts.join(', ')}
                     </p>
                   )}
                   {uploadResult.errors && uploadResult.errors.length > 0 && (
                     <div className="mt-2 text-xs text-destructive">
                       <p className="font-medium">Warnings:</p>
                       <ul className="list-disc list-inside mt-1">
                         {uploadResult.errors.slice(0, 5).map((error: string, idx: number) => (
                           <li key={idx}>{error}</li>
                         ))}
                         {uploadResult.errors.length > 5 && (
                           <li>...and {uploadResult.errors.length - 5} more</li>
                         )}
                       </ul>
                     </div>
                   )}
                 </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="text-sm text-muted-foreground space-y-3">
          <div>
            <p className="font-semibold text-foreground mb-2">📋 Instructions:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Upload a <strong>JSON</strong> or PDF timetable file</li>
              <li>JSON format automatically processes multiple cohorts</li>
              <li>Existing timetable data will be replaced</li>
              <li>Ensure room names match those in the system</li>
            </ul>
          </div>

          <div className="bg-muted/50 p-3 rounded-md border border-border">
            <p className="font-semibold text-foreground mb-2">📝 Expected JSON Format:</p>
            <pre className="text-xs overflow-x-auto bg-background p-2 rounded border border-border">
{`{
  "SNHU_2023_A": {
    "Monday": {
      "Session 1": {
        "Course": "Business Analytics",
        "Instructor": "Prof. Smith",
        "Classroom": "KARONGI",
        "Type": "Lecture",
        "Time": "09:00-11:00"
      }
    },
    "Tuesday": {
      "Session 2": {
        "Course": "Data Science",
        "Instructor": "Dr. Jones",
        "Classroom": "HUYE",
        "Type": "Lab",
        "Time": "14:00-16:00"
      }
    }
  }
}`}</pre>
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-foreground">⚠️ Important:</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Time format must be <code className="bg-muted px-1 py-0.5 rounded">HH:MM-HH:MM</code> (e.g., "14:00-15:30")</li>
              <li>Days: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday</li>
              <li>Required fields: Course, Time</li>
              <li>Optional fields: Instructor, Classroom, Type</li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}