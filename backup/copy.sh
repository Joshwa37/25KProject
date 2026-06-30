#!/bin/bash

time_stamp=$(date + "%Y-%m-%d_%H-%M-%S")
backupdir="./backup$time_stamp"

mkdir -p "$backupdir"

cp *.sh "$backupdir" 2>/dev/null

if [ $? -eq 0 ];then
	echo successfull
else
	echo not successfull
fi
