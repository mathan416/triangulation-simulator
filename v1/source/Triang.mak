# Microsoft Developer Studio Generated NMAKE File, Format Version 4.10
# ** DO NOT EDIT **

# TARGTYPE "Win32 (x86) Application" 0x0101

!IF "$(CFG)" == ""
CFG=Triang - Win32 Debug
!MESSAGE No configuration specified.  Defaulting to Triang - Win32 Debug.
!ENDIF 

!IF "$(CFG)" != "Triang - Win32 Release" && "$(CFG)" != "Triang - Win32 Debug"
!MESSAGE Invalid configuration "$(CFG)" specified.
!MESSAGE You can specify a configuration when running NMAKE on this makefile
!MESSAGE by defining the macro CFG on the command line.  For example:
!MESSAGE 
!MESSAGE NMAKE /f "Triang.mak" CFG="Triang - Win32 Debug"
!MESSAGE 
!MESSAGE Possible choices for configuration are:
!MESSAGE 
!MESSAGE "Triang - Win32 Release" (based on "Win32 (x86) Application")
!MESSAGE "Triang - Win32 Debug" (based on "Win32 (x86) Application")
!MESSAGE 
!ERROR An invalid configuration is specified.
!ENDIF 

!IF "$(OS)" == "Windows_NT"
NULL=
!ELSE 
NULL=nul
!ENDIF 
################################################################################
# Begin Project
# PROP Target_Last_Scanned "Triang - Win32 Debug"
CPP=cl.exe
RSC=rc.exe
MTL=mktyplib.exe

!IF  "$(CFG)" == "Triang - Win32 Release"

# PROP BASE Use_MFC 6
# PROP BASE Use_Debug_Libraries 0
# PROP BASE Output_Dir "Release"
# PROP BASE Intermediate_Dir "Release"
# PROP BASE Target_Dir ""
# PROP Use_MFC 6
# PROP Use_Debug_Libraries 0
# PROP Output_Dir "Release"
# PROP Intermediate_Dir "Release"
# PROP Target_Dir ""
OUTDIR=.\Release
INTDIR=.\Release

ALL : "$(OUTDIR)\Triang.exe"

CLEAN : 
	-@erase "$(INTDIR)\ChildFrm.obj"
	-@erase "$(INTDIR)\DistanceDlg.obj"
	-@erase "$(INTDIR)\MainFrm.obj"
	-@erase "$(INTDIR)\SpanningDlg.obj"
	-@erase "$(INTDIR)\StdAfx.obj"
	-@erase "$(INTDIR)\Triang.obj"
	-@erase "$(INTDIR)\Triang.pch"
	-@erase "$(INTDIR)\Triang.res"
	-@erase "$(INTDIR)\TriangDlg.obj"
	-@erase "$(INTDIR)\TriangDoc.obj"
	-@erase "$(INTDIR)\TriangView.obj"
	-@erase "$(OUTDIR)\Triang.exe"

"$(OUTDIR)" :
    if not exist "$(OUTDIR)/$(NULL)" mkdir "$(OUTDIR)"

# ADD BASE CPP /nologo /MD /W3 /GX /D "WIN32" /D "NDEBUG" /D "_WINDOWS" /D "_AFXDLL" /D "_MBCS" /Yu"stdafx.h" /c
# ADD CPP /nologo /MD /W3 /GX /D "WIN32" /D "NDEBUG" /D "_WINDOWS" /D "_AFXDLL" /D "_MBCS" /Yu"stdafx.h" /c
CPP_PROJ=/nologo /MD /W3 /GX /D "WIN32" /D "NDEBUG" /D "_WINDOWS" /D "_AFXDLL"\
 /D "_MBCS" /Fp"$(INTDIR)/Triang.pch" /Yu"stdafx.h" /Fo"$(INTDIR)/" /c 
CPP_OBJS=.\Release/
CPP_SBRS=.\.
# ADD BASE MTL /nologo /D "NDEBUG" /win32
# ADD MTL /nologo /D "NDEBUG" /win32
MTL_PROJ=/nologo /D "NDEBUG" /win32 
# ADD BASE RSC /l 0x409 /d "NDEBUG" /d "_AFXDLL"
# ADD RSC /l 0x409 /d "NDEBUG" /d "_AFXDLL"
RSC_PROJ=/l 0x409 /fo"$(INTDIR)/Triang.res" /d "NDEBUG" /d "_AFXDLL" 
BSC32=bscmake.exe
# ADD BASE BSC32 /nologo
# ADD BSC32 /nologo
BSC32_FLAGS=/nologo /o"$(OUTDIR)/Triang.bsc" 
BSC32_SBRS= \
	
LINK32=link.exe
# ADD BASE LINK32 /nologo /subsystem:windows /machine:I386
# ADD LINK32 /nologo /subsystem:windows /machine:I386
LINK32_FLAGS=/nologo /subsystem:windows /incremental:no\
 /pdb:"$(OUTDIR)/Triang.pdb" /machine:I386 /out:"$(OUTDIR)/Triang.exe" 
LINK32_OBJS= \
	"$(INTDIR)\ChildFrm.obj" \
	"$(INTDIR)\DistanceDlg.obj" \
	"$(INTDIR)\MainFrm.obj" \
	"$(INTDIR)\SpanningDlg.obj" \
	"$(INTDIR)\StdAfx.obj" \
	"$(INTDIR)\Triang.obj" \
	"$(INTDIR)\Triang.res" \
	"$(INTDIR)\TriangDlg.obj" \
	"$(INTDIR)\TriangDoc.obj" \
	"$(INTDIR)\TriangView.obj"

"$(OUTDIR)\Triang.exe" : "$(OUTDIR)" $(DEF_FILE) $(LINK32_OBJS)
    $(LINK32) @<<
  $(LINK32_FLAGS) $(LINK32_OBJS)
<<

!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"

# PROP BASE Use_MFC 6
# PROP BASE Use_Debug_Libraries 1
# PROP BASE Output_Dir "Debug"
# PROP BASE Intermediate_Dir "Debug"
# PROP BASE Target_Dir ""
# PROP Use_MFC 6
# PROP Use_Debug_Libraries 1
# PROP Output_Dir "Debug"
# PROP Intermediate_Dir "Debug"
# PROP Target_Dir ""
OUTDIR=.\Debug
INTDIR=.\Debug

ALL : "$(OUTDIR)\Triang.exe" "$(OUTDIR)\Triang.bsc"

CLEAN : 
	-@erase "$(INTDIR)\ChildFrm.obj"
	-@erase "$(INTDIR)\ChildFrm.sbr"
	-@erase "$(INTDIR)\DistanceDlg.obj"
	-@erase "$(INTDIR)\DistanceDlg.sbr"
	-@erase "$(INTDIR)\MainFrm.obj"
	-@erase "$(INTDIR)\MainFrm.sbr"
	-@erase "$(INTDIR)\SpanningDlg.obj"
	-@erase "$(INTDIR)\SpanningDlg.sbr"
	-@erase "$(INTDIR)\StdAfx.obj"
	-@erase "$(INTDIR)\StdAfx.sbr"
	-@erase "$(INTDIR)\Triang.obj"
	-@erase "$(INTDIR)\Triang.pch"
	-@erase "$(INTDIR)\Triang.res"
	-@erase "$(INTDIR)\Triang.sbr"
	-@erase "$(INTDIR)\TriangDlg.obj"
	-@erase "$(INTDIR)\TriangDlg.sbr"
	-@erase "$(INTDIR)\TriangDoc.obj"
	-@erase "$(INTDIR)\TriangDoc.sbr"
	-@erase "$(INTDIR)\TriangView.obj"
	-@erase "$(INTDIR)\TriangView.sbr"
	-@erase "$(INTDIR)\vc40.idb"
	-@erase "$(INTDIR)\vc40.pdb"
	-@erase "$(OUTDIR)\Triang.bsc"
	-@erase "$(OUTDIR)\Triang.exe"
	-@erase "$(OUTDIR)\Triang.ilk"
	-@erase "$(OUTDIR)\Triang.pdb"

"$(OUTDIR)" :
    if not exist "$(OUTDIR)/$(NULL)" mkdir "$(OUTDIR)"

# ADD BASE CPP /nologo /MDd /W3 /Gm /GX /Zi /Od /D "WIN32" /D "_DEBUG" /D "_WINDOWS" /D "_AFXDLL" /D "_MBCS" /Yu"stdafx.h" /c
# ADD CPP /nologo /MDd /W3 /Gm /GX /Zi /Od /D "WIN32" /D "_DEBUG" /D "_WINDOWS" /D "_AFXDLL" /D "_MBCS" /FR /Yu"stdafx.h" /c
CPP_PROJ=/nologo /MDd /W3 /Gm /GX /Zi /Od /D "WIN32" /D "_DEBUG" /D "_WINDOWS"\
 /D "_AFXDLL" /D "_MBCS" /FR"$(INTDIR)/" /Fp"$(INTDIR)/Triang.pch" /Yu"stdafx.h"\
 /Fo"$(INTDIR)/" /Fd"$(INTDIR)/" /c 
CPP_OBJS=.\Debug/
CPP_SBRS=.\Debug/
# ADD BASE MTL /nologo /D "_DEBUG" /win32
# ADD MTL /nologo /D "_DEBUG" /win32
MTL_PROJ=/nologo /D "_DEBUG" /win32 
# ADD BASE RSC /l 0x409 /d "_DEBUG" /d "_AFXDLL"
# ADD RSC /l 0x409 /d "_DEBUG" /d "_AFXDLL"
RSC_PROJ=/l 0x409 /fo"$(INTDIR)/Triang.res" /d "_DEBUG" /d "_AFXDLL" 
BSC32=bscmake.exe
# ADD BASE BSC32 /nologo
# ADD BSC32 /nologo
BSC32_FLAGS=/nologo /o"$(OUTDIR)/Triang.bsc" 
BSC32_SBRS= \
	"$(INTDIR)\ChildFrm.sbr" \
	"$(INTDIR)\DistanceDlg.sbr" \
	"$(INTDIR)\MainFrm.sbr" \
	"$(INTDIR)\SpanningDlg.sbr" \
	"$(INTDIR)\StdAfx.sbr" \
	"$(INTDIR)\Triang.sbr" \
	"$(INTDIR)\TriangDlg.sbr" \
	"$(INTDIR)\TriangDoc.sbr" \
	"$(INTDIR)\TriangView.sbr"

"$(OUTDIR)\Triang.bsc" : "$(OUTDIR)" $(BSC32_SBRS)
    $(BSC32) @<<
  $(BSC32_FLAGS) $(BSC32_SBRS)
<<

LINK32=link.exe
# ADD BASE LINK32 /nologo /subsystem:windows /debug /machine:I386
# ADD LINK32 /nologo /subsystem:windows /debug /machine:I386
LINK32_FLAGS=/nologo /subsystem:windows /incremental:yes\
 /pdb:"$(OUTDIR)/Triang.pdb" /debug /machine:I386 /out:"$(OUTDIR)/Triang.exe" 
LINK32_OBJS= \
	"$(INTDIR)\ChildFrm.obj" \
	"$(INTDIR)\DistanceDlg.obj" \
	"$(INTDIR)\MainFrm.obj" \
	"$(INTDIR)\SpanningDlg.obj" \
	"$(INTDIR)\StdAfx.obj" \
	"$(INTDIR)\Triang.obj" \
	"$(INTDIR)\Triang.res" \
	"$(INTDIR)\TriangDlg.obj" \
	"$(INTDIR)\TriangDoc.obj" \
	"$(INTDIR)\TriangView.obj"

"$(OUTDIR)\Triang.exe" : "$(OUTDIR)" $(DEF_FILE) $(LINK32_OBJS)
    $(LINK32) @<<
  $(LINK32_FLAGS) $(LINK32_OBJS)
<<

!ENDIF 

.c{$(CPP_OBJS)}.obj:
   $(CPP) $(CPP_PROJ) $<  

.cpp{$(CPP_OBJS)}.obj:
   $(CPP) $(CPP_PROJ) $<  

.cxx{$(CPP_OBJS)}.obj:
   $(CPP) $(CPP_PROJ) $<  

.c{$(CPP_SBRS)}.sbr:
   $(CPP) $(CPP_PROJ) $<  

.cpp{$(CPP_SBRS)}.sbr:
   $(CPP) $(CPP_PROJ) $<  

.cxx{$(CPP_SBRS)}.sbr:
   $(CPP) $(CPP_PROJ) $<  

################################################################################
# Begin Target

# Name "Triang - Win32 Release"
# Name "Triang - Win32 Debug"

!IF  "$(CFG)" == "Triang - Win32 Release"

!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"

!ENDIF 

################################################################################
# Begin Source File

SOURCE=.\ReadMe.txt

!IF  "$(CFG)" == "Triang - Win32 Release"

!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"

!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\Triang.cpp
DEP_CPP_TRIAN=\
	".\ChildFrm.h"\
	".\MainFrm.h"\
	".\StdAfx.h"\
	".\Triang.h"\
	".\TriangDoc.h"\
	".\TriangView.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\Triang.obj" : $(SOURCE) $(DEP_CPP_TRIAN) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\Triang.obj" : $(SOURCE) $(DEP_CPP_TRIAN) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\Triang.sbr" : $(SOURCE) $(DEP_CPP_TRIAN) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\StdAfx.cpp
DEP_CPP_STDAF=\
	".\StdAfx.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"

# ADD CPP /Yc"stdafx.h"

BuildCmds= \
	$(CPP) /nologo /MD /W3 /GX /D "WIN32" /D "NDEBUG" /D "_WINDOWS" /D "_AFXDLL"\
 /D "_MBCS" /Fp"$(INTDIR)/Triang.pch" /Yc"stdafx.h" /Fo"$(INTDIR)/" /c $(SOURCE) \
	

"$(INTDIR)\StdAfx.obj" : $(SOURCE) $(DEP_CPP_STDAF) "$(INTDIR)"
   $(BuildCmds)

"$(INTDIR)\Triang.pch" : $(SOURCE) $(DEP_CPP_STDAF) "$(INTDIR)"
   $(BuildCmds)

!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"

# ADD CPP /Yc"stdafx.h"

BuildCmds= \
	$(CPP) /nologo /MDd /W3 /Gm /GX /Zi /Od /D "WIN32" /D "_DEBUG" /D "_WINDOWS"\
 /D "_AFXDLL" /D "_MBCS" /FR"$(INTDIR)/" /Fp"$(INTDIR)/Triang.pch" /Yc"stdafx.h"\
 /Fo"$(INTDIR)/" /Fd"$(INTDIR)/" /c $(SOURCE) \
	

"$(INTDIR)\StdAfx.obj" : $(SOURCE) $(DEP_CPP_STDAF) "$(INTDIR)"
   $(BuildCmds)

"$(INTDIR)\StdAfx.sbr" : $(SOURCE) $(DEP_CPP_STDAF) "$(INTDIR)"
   $(BuildCmds)

"$(INTDIR)\Triang.pch" : $(SOURCE) $(DEP_CPP_STDAF) "$(INTDIR)"
   $(BuildCmds)

!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\MainFrm.cpp
DEP_CPP_MAINF=\
	".\MainFrm.h"\
	".\StdAfx.h"\
	".\Triang.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\MainFrm.obj" : $(SOURCE) $(DEP_CPP_MAINF) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\MainFrm.obj" : $(SOURCE) $(DEP_CPP_MAINF) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\MainFrm.sbr" : $(SOURCE) $(DEP_CPP_MAINF) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\ChildFrm.cpp
DEP_CPP_CHILD=\
	".\ChildFrm.h"\
	".\StdAfx.h"\
	".\Triang.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\ChildFrm.obj" : $(SOURCE) $(DEP_CPP_CHILD) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\ChildFrm.obj" : $(SOURCE) $(DEP_CPP_CHILD) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\ChildFrm.sbr" : $(SOURCE) $(DEP_CPP_CHILD) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\TriangDoc.cpp
DEP_CPP_TRIANG=\
	".\DistanceDlg.h"\
	".\SpanningDlg.h"\
	".\StdAfx.h"\
	".\Triang.h"\
	".\TriangDlg.h"\
	".\TriangDoc.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\TriangDoc.obj" : $(SOURCE) $(DEP_CPP_TRIANG) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\TriangDoc.obj" : $(SOURCE) $(DEP_CPP_TRIANG) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\TriangDoc.sbr" : $(SOURCE) $(DEP_CPP_TRIANG) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\TriangView.cpp
DEP_CPP_TRIANGV=\
	".\StdAfx.h"\
	".\Triang.h"\
	".\TriangDoc.h"\
	".\TriangView.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\TriangView.obj" : $(SOURCE) $(DEP_CPP_TRIANGV) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\TriangView.obj" : $(SOURCE) $(DEP_CPP_TRIANGV) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\TriangView.sbr" : $(SOURCE) $(DEP_CPP_TRIANGV) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\Triang.rc
DEP_RSC_TRIANG_=\
	".\carleton_logo.bmp"\
	".\res\Toolbar.bmp"\
	".\res\Triang.ico"\
	".\res\Triang.rc2"\
	".\res\TriangDoc.ico"\
	

"$(INTDIR)\Triang.res" : $(SOURCE) $(DEP_RSC_TRIANG_) "$(INTDIR)"
   $(RSC) $(RSC_PROJ) $(SOURCE)


# End Source File
################################################################################
# Begin Source File

SOURCE=.\TriangDlg.cpp
DEP_CPP_TRIANGD=\
	".\StdAfx.h"\
	".\Triang.h"\
	".\TriangDlg.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\TriangDlg.obj" : $(SOURCE) $(DEP_CPP_TRIANGD) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\TriangDlg.obj" : $(SOURCE) $(DEP_CPP_TRIANGD) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\TriangDlg.sbr" : $(SOURCE) $(DEP_CPP_TRIANGD) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\DistanceDlg.cpp
DEP_CPP_DISTA=\
	".\DistanceDlg.h"\
	".\StdAfx.h"\
	".\Triang.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\DistanceDlg.obj" : $(SOURCE) $(DEP_CPP_DISTA) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\DistanceDlg.obj" : $(SOURCE) $(DEP_CPP_DISTA) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\DistanceDlg.sbr" : $(SOURCE) $(DEP_CPP_DISTA) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
################################################################################
# Begin Source File

SOURCE=.\SpanningDlg.cpp
DEP_CPP_SPANN=\
	".\SpanningDlg.h"\
	".\StdAfx.h"\
	".\Triang.h"\
	

!IF  "$(CFG)" == "Triang - Win32 Release"


"$(INTDIR)\SpanningDlg.obj" : $(SOURCE) $(DEP_CPP_SPANN) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ELSEIF  "$(CFG)" == "Triang - Win32 Debug"


"$(INTDIR)\SpanningDlg.obj" : $(SOURCE) $(DEP_CPP_SPANN) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"

"$(INTDIR)\SpanningDlg.sbr" : $(SOURCE) $(DEP_CPP_SPANN) "$(INTDIR)"\
 "$(INTDIR)\Triang.pch"


!ENDIF 

# End Source File
# End Target
# End Project
################################################################################
