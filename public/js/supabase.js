const SUPABASE_URL = "https://pilfjxdyzmotnqdrtpmd.supabase.co"
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBpbGZqeGR5em1vdG5xZHJ0cG1kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU3Mzc1OTUsImV4cCI6MjA5MTMxMzU5NX0.pxk8xrJeYoM0N6MEgBZWpM4gl074zDBb_E9ZJM7P34A"

const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
)

window.supabaseClient = supabaseClient